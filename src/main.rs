mod commands;
mod recommend;
use argon2::{
    Argon2, PasswordHash, PasswordHasher, PasswordVerifier,
    password_hash::{SaltString, rand_core::OsRng},
};
use axum::{
    Json, Router,
    extract::{DefaultBodyLimit, Path, State},
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
};
use serde_json::{Value, json};
use sqlx::{PgPool, postgres::PgConnectOptions};
use std::env;
use tower_http::services::ServeDir;
use uuid::Uuid;

#[derive(Clone)]
struct App {
    pool: PgPool,
    demo: bool,
}
struct Error(&'static str);
type Result<T> = std::result::Result<T, Error>;
impl IntoResponse for Error {
    fn into_response(self) -> Response {
        let code = match self.0 {
            "forbidden" => 403,
            "login" => 401,
            "conflict" => 409,
            "error" => 500,
            _ => 400,
        };
        (
            StatusCode::from_u16(code).unwrap(),
            Json(json!({"error":self.0})),
        )
            .into_response()
    }
}
impl From<sqlx::Error> for Error {
    fn from(e: sqlx::Error) -> Self {
        if let Some(d) = e.as_database_error() {
            if d.is_unique_violation() || matches!(d.code().as_deref(), Some("40001" | "40P01")) {
                return Error("conflict");
            }
            if d.is_check_violation() || d.is_foreign_key_violation() {
                return Error("invalid");
            }
        }
        eprintln!(
            "Database operation failed: {:?}",
            e.as_database_error().and_then(|d| d.code())
        );
        Error("error")
    }
}
fn require(ok: bool, code: &'static str) -> Result<()> {
    if ok { Ok(()) } else { Err(Error(code)) }
}
fn token(h: &HeaderMap) -> Option<&str> {
    h.get("cookie")?
        .to_str()
        .ok()?
        .split(';')
        .find_map(|s| s.trim().strip_prefix("sw="))
        .filter(|s| Uuid::parse_str(s).is_ok())
}
fn check(h: &HeaderMap) -> Result<()> {
    require(h.get("x-shelfwise").is_some_and(|v| v == "1"), "forbidden")
}
struct Actor {
    id: i32,
    role: String,
}
impl Actor {
    fn staff(&self) -> bool {
        matches!(self.role.as_str(), "Admin" | "Librarian")
    }
    fn admin(&self) -> bool {
        self.role == "Admin"
    }
}
async fn actor(a: &App, h: &HeaderMap) -> Result<Actor> {
    let (id,role)=sqlx::query_as("SELECT r.id,role FROM sessions s JOIN readers r ON r.id=s.reader_id WHERE token=$1::text::uuid AND expires>now() AND NOT archived")
 .bind(token(h).ok_or(Error("login"))?).fetch_optional(&a.pool).await?.ok_or(Error("login"))?;
    Ok(Actor { id, role })
}
async fn hash(password: String) -> Result<String> {
    require((10..=128).contains(&password.len()), "account")?;
    tokio::task::spawn_blocking(move || {
        Argon2::default()
            .hash_password(password.as_bytes(), &SaltString::generate(&mut OsRng))
            .map(|p| p.to_string())
            .map_err(|_| Error("error"))
    })
    .await
    .map_err(|_| Error("error"))?
}
async fn login(State(a): State<App>, h: HeaderMap, Json(c): Json<Value>) -> Result<Response> {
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
        let valid = tokio::task::spawn_blocking(move || {
            PasswordHash::new(&encoded).is_ok_and(|p| {
                Argon2::default()
                    .verify_password(password.as_bytes(), &p)
                    .is_ok()
            })
        })
        .await
        .map_err(|_| Error("error"))?;
        require(valid, "login")?;
    }
    let key = Uuid::new_v4().to_string();
    sqlx::query("DELETE FROM sessions WHERE expires<=now() OR token::text=$1")
        .bind(token(&h))
        .execute(&a.pool)
        .await?;
    sqlx::query("INSERT INTO sessions(token,reader_id) VALUES($1::text::uuid,$2)")
        .bind(&key)
        .bind(id)
        .execute(&a.pool)
        .await?;
    Ok((
        [(
            "set-cookie",
            format!("sw={key}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800"),
        )],
        StatusCode::NO_CONTENT,
    )
        .into_response())
}
async fn logout(State(a): State<App>, h: HeaderMap) -> Result<Response> {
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
async fn session(State(a): State<App>, h: HeaderMap) -> Json<Value> {
    Json(json!({"demo":a.demo,"authenticated":actor(&a,&h).await.is_ok()}))
}
async fn library(State(a): State<App>, h: HeaderMap) -> Result<Json<Value>> {
    let u = actor(&a, &h).await?;
    let mut data: Value = sqlx::query_scalar(include_str!("../database/library.sql"))
        .bind(u.id)
        .bind(u.staff())
        .bind(u.admin())
        .fetch_one(&a.pool)
        .await?;
    let signals=sqlx::query_as("SELECT reader_id,book_id,max(stars) FROM (SELECT reader_id,book_id,stars FROM reviews UNION ALL SELECT DISTINCT reader_id,book_id,3 FROM loans JOIN copies ON copy_id=copies.id WHERE NOT EXISTS(SELECT 1 FROM reviews v WHERE v.book_id=copies.book_id AND v.reader_id=loans.reader_id)) s GROUP BY reader_id,book_id").fetch_all(&a.pool).await?;
    data["picks"] = json!(recommend::rank(u.id, &data["books"], signals, 0.5));
    Ok(Json(data))
}
#[tokio::main]
async fn main() -> std::result::Result<(), Box<dyn std::error::Error>> {
    let demo = env::var("DEMO").is_ok_and(|s| s == "true");
    let db = if env::var("TEST_DB").is_ok_and(|s| s == "true") {
        "shelfwise_test"
    } else {
        "shelfwise"
    };
    let opts = PgConnectOptions::new()
        .host(&env::var("DB_HOST").unwrap_or("127.0.0.1".into()))
        .port(env::var("DB_PORT").unwrap_or("15439".into()).parse()?)
        .username("shelfwise")
        .password(&env::var("DB_PASSWORD")?)
        .database(db);
    let pool = PgPool::connect_with(opts).await?;
    sqlx::migrate!().run(&pool).await?;
    let mut tx = pool.begin().await?;
    sqlx::query("LOCK TABLE readers IN SHARE ROW EXCLUSIVE MODE")
        .execute(&mut *tx)
        .await?;
    if !sqlx::query_scalar::<_, bool>("SELECT EXISTS(SELECT FROM readers)")
        .fetch_one(&mut *tx)
        .await?
    {
        let pw = hash(env::var("SEED_PASSWORD")?)
            .await
            .map_err(|_| "Invalid seed password")?;
        sqlx::query("INSERT INTO readers(name,email,phone,password_hash,role) VALUES($1,'admin@shelfwise.test','555-0100',$2,'Admin')").bind(if demo{"Olivia Reed"}else{"Administrator"}).bind(pw).execute(&mut *tx).await?;
        if demo {
            sqlx::raw_sql(include_str!("../database/demo.sql"))
                .execute(&mut *tx)
                .await?;
        }
    }
    tx.commit().await?;
    let api = Router::new()
        .route("/session", get(session))
        .route("/login", post(login))
        .route("/logout", post(logout))
        .route("/library", get(library))
        .route("/actions/{action}", post(commands::execute))
        .layer(DefaultBodyLimit::max(16384))
        .layer(axum::middleware::map_response(
            |mut r: Response| async move {
                r.headers_mut()
                    .insert("cache-control", "no-store".parse().unwrap());
                r
            },
        ));
    let app = Router::new()
        .nest("/api", api)
        .route(
            "/openapi.json",
            get(|| async {
                Json(serde_json::from_str::<Value>(include_str!("../docs/openapi.json")).unwrap())
            }),
        )
        .fallback_service(ServeDir::new("frontend/dist"))
        .with_state(App { pool, demo });
    let listener =
        tokio::net::TcpListener::bind(env::var("LISTEN").unwrap_or("127.0.0.1:5088".into()))
            .await?;
    println!("ShelfWise listening on {}", listener.local_addr()?);
    axum::serve(listener, app).await?;
    Ok(())
}
