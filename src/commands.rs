use super::*;
use sqlx::PgConnection;

fn field<'a>(c: &'a Value, key: &str, max: usize) -> Result<&'a str> {
    let s = c[key].as_str().unwrap_or("").trim();
    require(!s.is_empty() && s.chars().count() <= max, "invalid")?;
    Ok(s)
}
fn number(c: &Value, key: &str) -> i32 {
    c[key].as_i64().and_then(|i| i.try_into().ok()).unwrap_or(0)
}
fn isbn(s: &str) -> bool {
    s.len() == 13
        && s.bytes().all(|b| b.is_ascii_digit())
        && s.bytes()
            .enumerate()
            .map(|(i, b)| (b - b'0') as u32 * if i % 2 == 0 { 1 } else { 3 })
            .sum::<u32>()
            .is_multiple_of(10)
}
fn eligible(id: i32, queue: &[i32], free: usize) -> bool {
    free > queue.len() || queue.iter().take(free).any(|&v| v == id)
}

async fn book(db: &mut PgConnection, c: &Value, id: i32) -> Result<i32> {
    let title = field(c, "title", 160)?;
    let code = field(c, "isbn", 13)?;
    require(isbn(code), "isbn")?;
    let cover = c["cover"].as_str().unwrap_or("");
    require(
        cover.is_empty() || cover.starts_with("https://") && cover.len() <= 500,
        "invalid",
    )?;
    let publisher: i32 = sqlx::query_scalar(
        "INSERT INTO publishers(name)
            VALUES($1)
            ON CONFLICT(name) DO UPDATE
            SET name=excluded.name
            RETURNING id",
    )
    .bind(field(c, "publisher", 140)?)
    .fetch_one(&mut *db)
    .await?;
    let sql = if id == 0 {
        "INSERT INTO books(title,isbn,cover,publisher_id) VALUES($1,$2,$3,$4) RETURNING id"
    } else {
        "UPDATE books
            SET title=$1,isbn=$2,cover=$3,publisher_id=$4
            WHERE id=$5
            AND NOT archived
            RETURNING id"
    };
    let mut q = sqlx::query_scalar(sql)
        .bind(title)
        .bind(code)
        .bind(cover)
        .bind(publisher);
    if id != 0 {
        q = q.bind(id)
    }
    let key: i32 = q.fetch_optional(&mut *db).await?.ok_or(Error("missing"))?;
    for (table, column) in [("authors", "author_id"), ("categories", "category_id")] {
        // SQL identifiers come exclusively from the fixed pairs above.
        sqlx::query(&format!("DELETE FROM book_{table} WHERE book_id=$1"))
            .bind(key)
            .execute(&mut *db)
            .await?;
        for s in field(c, table, 500)?.split([',', '،']).map(str::trim) {
            require(!s.is_empty() && s.chars().count() <= 140, "invalid")?;
            sqlx::query(&format!("WITH item AS (INSERT INTO {table}(name) VALUES($1) ON CONFLICT(name) DO UPDATE SET name=excluded.name RETURNING id) INSERT INTO book_{table}(book_id,{column}) SELECT $2,id FROM item ON CONFLICT DO NOTHING")).bind(s).bind(key).execute(&mut *db).await?;
        }
    }
    let existing: i32 = sqlx::query_scalar("SELECT count(*)::int FROM copies WHERE book_id=$1")
        .bind(key)
        .fetch_one(&mut *db)
        .await?;
    let count = number(c, "copies");
    require((existing.max(1)..=100).contains(&count), "invalid")?;
    sqlx::query("INSERT INTO copies(book_id) SELECT $1 FROM generate_series(1,$2)")
        .bind(key)
        .bind(count - existing)
        .execute(db)
        .await?;
    Ok(key)
}

async fn issue(db: &mut PgConnection, book: i32, reader: i32) -> Result<i32> {
    let free: Vec<i32> = sqlx::query_scalar(
        "SELECT id
            FROM copies
            WHERE book_id=$1
            AND NOT EXISTS(SELECT
            FROM loans
            WHERE copy_id=copies.id
            AND returned IS NULL) ORDER BY id",
    )
    .bind(book)
    .fetch_all(&mut *db)
    .await?;
    let queue: Vec<i32> = sqlx::query_scalar(
        "SELECT reader_id FROM reservations WHERE book_id=$1 AND NOT closed ORDER BY id",
    )
    .bind(book)
    .fetch_all(&mut *db)
    .await?;
    require(eligible(reader, &queue, free.len()), "queue")?;
    let loan = sqlx::query_scalar(
        "INSERT INTO loans(reader_id,copy_id) SELECT id,$1
            FROM readers
            WHERE id=$2
            AND NOT archived
            AND NOT EXISTS(SELECT
            FROM loans
            JOIN copies ON copy_id=copies.id
            WHERE reader_id=$2
            AND book_id=$3
            AND returned IS NULL)
            RETURNING id",
    )
    .bind(free[0])
    .bind(reader)
    .bind(book)
    .fetch_optional(&mut *db)
    .await?
    .ok_or(Error("busy"))?;
    sqlx::query(
        "UPDATE reservations SET closed=true WHERE reader_id=$1 AND book_id=$2 AND NOT closed",
    )
    .bind(reader)
    .bind(book)
    .execute(&mut *db)
    .await?;
    sqlx::query("INSERT INTO notices(reader_id,en,fa) SELECT $1,'Checked out · '||title,'ثبت امانت · '||title
            FROM books
            WHERE id=$2").bind(reader).bind(book).execute(db).await?;
    Ok(loan)
}

async fn check_in(db: &mut PgConnection, id: i32) -> Result<()> {
    let book: i32 = sqlx::query_scalar(
        "UPDATE loans l
            SET returned=current_date
            FROM copies c
            WHERE l.id=$1
            AND l.copy_id=c.id
            AND returned IS NULL
            RETURNING c.book_id",
    )
    .bind(id)
    .fetch_optional(&mut *db)
    .await?
    .ok_or(Error("missing"))?;
    sqlx::query("INSERT INTO fines SELECT id,(returned-due)*25,false FROM loans WHERE id=$1 AND returned>due").bind(id).execute(&mut *db).await?;
    sqlx::query("INSERT INTO notices(reader_id,en,fa)
 SELECT reader_id,'Available · '||title,'آمادهٔ دریافت · '||title FROM reservations q JOIN books b ON b.id=q.book_id
 WHERE book_id=$1 AND NOT closed ORDER BY q.id LIMIT 1 OFFSET
 (SELECT count(*)-1 FROM copies c WHERE book_id=$1 AND NOT EXISTS(SELECT FROM loans WHERE copy_id=c.id AND returned IS NULL))").bind(book).execute(db).await?;
    Ok(())
}

pub(super) async fn execute(
    State(a): State<App>,
    h: HeaderMap,
    Path(action): Path<String>,
    Json(c): Json<Value>,
) -> Result<StatusCode> {
    check(&h)?;
    let user = actor(&a, &h).await?;
    let me = user.id;
    let id = number(&c, "id");
    let mut target = id;
    if action == "user" {
        require(
            user.staff() && (user.admin() || c["role"].as_str().unwrap_or("Member") == "Member"),
            "forbidden",
        )?;
    }
    let password = if action == "user" && user.staff() && id == 0 {
        Some(hash(field(&c, "password", 128)?.into()).await?)
    } else {
        None
    };
    let mut tx = a.pool.begin().await?;
    let db = &mut *tx;
    // Short commands serialize on one library-wide lock. Readers can still browse.
    sqlx::query("SELECT pg_advisory_xact_lock(71125)")
        .execute(&mut *db)
        .await?;
    require(
        sqlx::query_scalar("SELECT EXISTS(SELECT FROM readers WHERE id=$1 AND NOT archived)")
            .bind(me)
            .fetch_one(&mut *db)
            .await?,
        "login",
    )?;
    let staff = user.staff();
    if matches!(action.as_str(), "reserve" | "review") || action == "issue" && staff {
        require(
            sqlx::query_scalar("SELECT EXISTS(SELECT FROM books WHERE id=$1 AND NOT archived)")
                .bind(id)
                .fetch_one(&mut *db)
                .await?,
            "missing",
        )?;
    }
    match action.as_str() {
        "user" if staff => {
            let role = c["role"].as_str().unwrap_or("Member");
            require(
                role == "Member" || user.admin() && matches!(role, "Admin" | "Librarian"),
                "forbidden",
            )?;
            let email = field(&c, "email", 180)?.to_lowercase();
            require(
                email.split_once('@').is_some_and(|(name, domain)| {
                    !name.is_empty() && domain.contains('.') && !domain.contains('@')
                }) && !email.contains(char::is_whitespace),
                "account",
            )?;
            let name = field(&c, "name", 80)?;
            let phone = field(&c, "phone", 24)?;
            target = if let Some(pw) = password {
                sqlx::query_scalar("INSERT INTO readers(name,email,phone,role,password_hash) VALUES($1,$2,$3,$4,$5) RETURNING id").bind(name).bind(email).bind(phone).bind(role).bind(pw).fetch_one(&mut *db).await?
            } else {
                sqlx::query_scalar(
                    "UPDATE readers
            SET name=$1,email=$2,phone=$3
            WHERE role=$4
            AND id=$5
            AND NOT archived
            RETURNING id",
                )
                .bind(name)
                .bind(email)
                .bind(phone)
                .bind(role)
                .bind(id)
                .fetch_optional(&mut *db)
                .await?
                .ok_or(Error("forbidden"))?
            };
        }
        "archive-user" if staff => {
            require(id != me, "forbidden")?;
            let res = sqlx::query(
                "UPDATE readers
            SET archived=true
            WHERE id=$1
            AND NOT archived
            AND ($2 OR role='Member')
            AND NOT EXISTS(SELECT
            FROM loans l
            LEFT JOIN fines f ON f.loan_id=l.id
            WHERE reader_id=$1
            AND (returned IS NULL OR NOT paid))
            AND NOT EXISTS(SELECT
            FROM reservations
            WHERE reader_id=$1
            AND NOT closed)",
            )
            .bind(id)
            .bind(user.admin())
            .execute(&mut *db)
            .await?;
            require(res.rows_affected() == 1, "busy")?;
        }
        "book" if staff => target = book(db, &c, id).await?,
        "archive-book" if staff => {
            let res = sqlx::query(
                "UPDATE books
            SET archived=true
            WHERE id=$1
            AND NOT archived
            AND NOT EXISTS(SELECT
            FROM loans l
            JOIN copies c ON l.copy_id=c.id
            WHERE book_id=$1
            AND returned IS NULL)
            AND NOT EXISTS(SELECT
            FROM reservations
            WHERE book_id=$1
            AND NOT closed)",
            )
            .bind(id)
            .execute(&mut *db)
            .await?;
            require(res.rows_affected() == 1, "busy")?;
        }
        "issue" if staff => target = issue(db, id, number(&c, "readerId")).await?,
        "return" if staff => check_in(db, id).await?,
        "renew" => {
            let res = sqlx::query(
                "UPDATE loans l
            SET renewed=true,due=due+14
            FROM copies c
            WHERE l.id=$1
            AND l.copy_id=c.id
            AND ($2 OR l.reader_id=$3)
            AND returned IS NULL
            AND NOT renewed
            AND due>=current_date
            AND NOT EXISTS(SELECT
            FROM reservations r
            WHERE r.book_id=c.book_id
            AND NOT closed)",
            )
            .bind(id)
            .bind(staff)
            .bind(me)
            .execute(&mut *db)
            .await?;
            require(res.rows_affected() == 1, "renew")?;
        }
        "paid" if staff => {
            require(
                sqlx::query("UPDATE fines SET paid=true WHERE loan_id=$1 AND NOT paid")
                    .bind(id)
                    .execute(&mut *db)
                    .await?
                    .rows_affected()
                    == 1,
                "missing",
            )?;
        }
        "reserve" => {
            require(
                sqlx::query(
                    "INSERT INTO reservations(reader_id,book_id) SELECT $1,$2
            WHERE NOT EXISTS(SELECT
            FROM loans
            JOIN copies ON copy_id=copies.id
            WHERE reader_id=$1
            AND book_id=$2
            AND returned IS NULL)",
                )
                .bind(me)
                .bind(id)
                .execute(&mut *db)
                .await?
                .rows_affected()
                    == 1,
                "busy",
            )?;
        }
        "cancel" => {
            require(sqlx::query("UPDATE reservations SET closed=true WHERE id=$1 AND NOT closed AND ($2 OR reader_id=$3)").bind(id).bind(staff).bind(me).execute(&mut *db).await?.rows_affected()==1,"missing")?;
        }
        "review" => {
            let comment = c["comment"].as_str().unwrap_or("");
            require(comment.chars().count() <= 500, "invalid")?;
            sqlx::query(
                "INSERT INTO reviews
            VALUES($1,$2,$3,$4)
            ON CONFLICT(reader_id,book_id) DO UPDATE
            SET stars=excluded.stars,comment=excluded.comment",
            )
            .bind(me)
            .bind(id)
            .bind(number(&c, "stars"))
            .bind(comment)
            .execute(&mut *db)
            .await?;
        }
        "seen" => {
            sqlx::query("UPDATE notices SET seen=true WHERE reader_id=$1")
                .bind(me)
                .execute(&mut *db)
                .await?;
        }
        _ => return Err(Error("forbidden")),
    }
    sqlx::query("INSERT INTO audits(reader_id,action,target) VALUES($1,$2,$3)")
        .bind(me)
        .bind(action)
        .bind(target)
        .execute(&mut *db)
        .await?;
    tx.commit().await?;
    Ok(StatusCode::NO_CONTENT)
}
#[test]
fn checksum() {
    assert!(isbn("9780441172719"));
    assert!(!isbn("9780441172710"));
    assert!(!isbn("x"));
}
#[test]
fn queue_priority() {
    assert!(!eligible(1, &[], 0));
    assert!(eligible(1, &[1, 2], 1));
    assert!(!eligible(2, &[1, 2], 1));
    assert!(eligible(3, &[1, 2], 3));
}
