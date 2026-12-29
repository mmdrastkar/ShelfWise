ALTER TABLE readers
 ADD COLUMN attempts int NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 6),
 ADD COLUMN attempt_window timestamptz NOT NULL DEFAULT now();
CREATE INDEX active_queue ON reservations(book_id,id) WHERE NOT closed;
CREATE INDEX readers_loans ON loans(reader_id,borrowed DESC);
CREATE INDEX session_expiry ON sessions(expires);
CREATE INDEX reader_notices ON notices(reader_id,id DESC);
