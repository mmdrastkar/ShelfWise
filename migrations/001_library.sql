CREATE TABLE readers (
 id serial PRIMARY KEY, name varchar(80) NOT NULL, email varchar(180) NOT NULL,
 phone varchar(24) NOT NULL, password_hash text NOT NULL,
 role text NOT NULL CHECK(role IN ('Admin','Librarian','Member')),
 archived boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX reader_email ON readers(lower(email));
CREATE TABLE sessions (
 token uuid PRIMARY KEY, reader_id int NOT NULL REFERENCES readers,
 expires timestamptz NOT NULL DEFAULT now()+interval '8 hours'
);
CREATE TABLE publishers (id serial PRIMARY KEY, name varchar(140) UNIQUE NOT NULL);
CREATE TABLE authors (id serial PRIMARY KEY, name varchar(140) UNIQUE NOT NULL);
CREATE TABLE categories (id serial PRIMARY KEY, name varchar(140) UNIQUE NOT NULL);
CREATE TABLE books (
 id serial PRIMARY KEY, title varchar(160) NOT NULL, isbn varchar(13) NOT NULL,
 publisher_id int NOT NULL REFERENCES publishers, cover varchar(500) NOT NULL DEFAULT '',
 archived boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX active_isbn ON books(isbn) WHERE NOT archived;
CREATE TABLE book_authors (book_id int REFERENCES books, author_id int REFERENCES authors, PRIMARY KEY(book_id,author_id));
CREATE TABLE book_categories (book_id int REFERENCES books, category_id int REFERENCES categories, PRIMARY KEY(book_id,category_id));
CREATE TABLE copies (id serial PRIMARY KEY, book_id int NOT NULL REFERENCES books);
CREATE INDEX inventory ON copies(book_id);
CREATE TABLE loans (
 id serial PRIMARY KEY, reader_id int NOT NULL REFERENCES readers, copy_id int NOT NULL REFERENCES copies,
 borrowed date NOT NULL DEFAULT current_date, due date NOT NULL DEFAULT current_date+14,
 returned date, renewed boolean NOT NULL DEFAULT false,
 CHECK(due>=borrowed AND returned>=borrowed)
);
CREATE UNIQUE INDEX one_checkout ON loans(copy_id) WHERE returned IS NULL;
CREATE TABLE fines (loan_id int PRIMARY KEY REFERENCES loans, cents int NOT NULL CHECK(cents>0), paid boolean NOT NULL DEFAULT false);
CREATE TABLE reservations (
 id serial PRIMARY KEY, reader_id int NOT NULL REFERENCES readers, book_id int NOT NULL REFERENCES books,
 created timestamptz NOT NULL DEFAULT now(), closed boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX one_hold ON reservations(book_id,reader_id) WHERE NOT closed;
CREATE TABLE reviews (
 reader_id int REFERENCES readers, book_id int REFERENCES books,
 stars int NOT NULL CHECK(stars BETWEEN 1 AND 5), comment varchar(500) NOT NULL,
 PRIMARY KEY(reader_id,book_id)
);
CREATE TABLE notices (
 id serial PRIMARY KEY, reader_id int NOT NULL REFERENCES readers, en text NOT NULL, fa text NOT NULL,
 seen boolean NOT NULL DEFAULT false
);
CREATE TABLE audits (
 id serial PRIMARY KEY, reader_id int NOT NULL REFERENCES readers,
 action text NOT NULL, target int NOT NULL, at timestamptz NOT NULL DEFAULT now()
);
