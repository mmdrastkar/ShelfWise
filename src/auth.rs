use super::*;
pub(crate) fn token(h: &HeaderMap) -> Option<&str> {
    h.get("cookie")?
        .to_str()
        .ok()?
        .split(';')
        .find_map(|s| s.trim().strip_prefix("sw="))
        .filter(|s| Uuid::parse_str(s).is_ok())
}
pub(crate) fn check(h: &HeaderMap) -> Result<()> {
    require(h.get("x-shelfwise").is_some_and(|v| v == "1"), "forbidden")
}
pub(crate) struct Actor {
    pub(crate) id: i32,
    role: String,
}
impl Actor {
    pub(crate) fn staff(&self) -> bool {
        matches!(self.role.as_str(), "Admin" | "Librarian")
    }
    pub(crate) fn admin(&self) -> bool {
        self.role == "Admin"
    }
}
pub(crate) async fn actor(a: &App, h: &HeaderMap) -> Result<Actor> {
    let (id,role)=sqlx::query_as("SELECT r.id,role FROM sessions s JOIN readers r ON r.id=s.reader_id WHERE token=$1::text::uuid AND expires>now() AND NOT archived")
 .bind(token(h).ok_or(Error("login"))?).fetch_optional(&a.pool).await?.ok_or(Error("login"))?;
    Ok(Actor { id, role })
}
pub(crate) async fn hash(password: String) -> Result<String> {
    require((10..=128).contains(&password.chars().count()), "account")?;
    tokio::task::spawn_blocking(move || {
        Argon2::default()
            .hash_password(password.as_bytes(), &SaltString::generate(&mut OsRng))
            .map(|p| p.to_string())
            .map_err(|_| Error("error"))
    })
    .await
    .map_err(|_| Error("error"))?
}
pub(crate) async fn login(
    State(a): State<App>,
    h: HeaderMap,
    Json(c): Json<Value>,
) -> Result<Response> {
    check(&h)?;
    let email = c["email"].as_str().unwrap_or("").trim().to_lowercase();
    let (id, encoded): (i32, String) = sqlx::query_as(
        "SELECT id,password_hash FROM readers WHERE lower(email)=$1 AND NOT archived",
    )
    .bind(&email)
    .fetch_optional(&a.pool)
    .await?
    .ok_or(Error("login"))?;
    if !(a.demo
        && c["demo"] == true
        && matches!(
            email.as_str(),
            "admin@shelfwise.test" | "desk@shelfwise.test" | "alex@shelfwise.test"
        ))
    {
        let password = c["password"].as_str().unwrap_or("").to_owned();
        verify(&a, id, &encoded, password, "login").await?;
    }
    let mut tx = a.pool.begin().await?;
    let current: String = sqlx::query_scalar(
        "SELECT password_hash FROM readers WHERE id=$1 AND NOT archived FOR UPDATE",
    )
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or(Error("login"))?;
    require(current == encoded, "login")?;
    let key = Uuid::new_v4().to_string();
    sqlx::query("DELETE FROM sessions WHERE expires<=now() OR token::text=$1")
        .bind(token(&h))
        .execute(&mut *tx)
        .await?;
    sqlx::query("INSERT INTO sessions(token,reader_id) VALUES($1::text::uuid,$2)")
        .bind(&key)
        .bind(id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok((
        [(
            "set-cookie",
            format!("sw={key}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800"),
        )],
        StatusCode::NO_CONTENT,
    )
        .into_response())
}
pub(crate) async fn logout(State(a): State<App>, h: HeaderMap) -> Result<Response> {
    check(&h)?;
    sqlx::query("DELETE FROM sessions WHERE token::text=$1")
        .bind(token(&h))
        .execute(&a.pool)
        .await?;
    Ok((
        [(
            "set-cookie",
            "sw=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0",
        )],
        StatusCode::NO_CONTENT,
    )
        .into_response())
}
pub(crate) async fn session(State(a): State<App>, h: HeaderMap) -> Json<Value> {
    Json(json!({"demo":a.demo,"authenticated":actor(&a,&h).await.is_ok()}))
}

async fn verify(
    a: &App,
    id: i32,
    stored: &str,
    password: String,
    code: &'static str,
) -> Result<()> {
    // Reserve an attempt atomically before scheduling expensive password verification.
    let allowed=sqlx::query("UPDATE readers SET
      attempts=CASE WHEN attempt_window < now()-interval '5 minutes' THEN 1 ELSE attempts+1 END,
      attempt_window=CASE WHEN attempt_window < now()-interval '5 minutes' THEN now() ELSE attempt_window END
      WHERE id=$1 AND (attempts<6 OR attempt_window < now()-interval '5 minutes')")
      .bind(id).execute(&a.pool).await?;
    require(allowed.rows_affected() == 1, "throttled")?;
    let encoded = stored.to_owned();
    let valid = tokio::task::spawn_blocking(move || {
        PasswordHash::new(&encoded).is_ok_and(|hash| {
            Argon2::default()
                .verify_password(password.as_bytes(), &hash)
                .is_ok()
        })
    })
    .await
    .map_err(|_| Error("error"))?;
    require(valid, code)?;
    sqlx::query("UPDATE readers SET attempts=0,attempt_window=now() WHERE id=$1")
        .bind(id)
        .execute(&a.pool)
        .await?;
    Ok(())
}

pub(crate) async fn change_password(
    State(a): State<App>,
    h: HeaderMap,
    Json(c): Json<Value>,
) -> Result<StatusCode> {
    check(&h)?;
    let reader = actor(&a, &h).await?;
    let old = c["current"].as_str().unwrap_or("");
    let new = c["password"].as_str().unwrap_or("");
    require(old != new, "different")?;
    let stored: String = sqlx::query_scalar("SELECT password_hash FROM readers WHERE id=$1")
        .bind(reader.id)
        .fetch_one(&a.pool)
        .await?;
    verify(&a, reader.id, &stored, old.to_string(), "current").await?;
    let encoded = hash(new.to_string()).await?;
    let mut tx = a.pool.begin().await?;
    let updated = sqlx::query(
        "UPDATE readers SET password_hash=$1 WHERE id=$2 AND password_hash=$3 AND NOT archived",
    )
    .bind(encoded)
    .bind(reader.id)
    .bind(stored)
    .execute(&mut *tx)
    .await?;
    require(updated.rows_affected() == 1, "conflict")?;
    sqlx::query("DELETE FROM sessions WHERE reader_id=$1")
        .bind(reader.id)
        .execute(&mut *tx)
        .await?;
    sqlx::query("INSERT INTO audits(reader_id,action,target) VALUES($1,'password',$1)")
        .bind(reader.id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(StatusCode::NO_CONTENT)
}
