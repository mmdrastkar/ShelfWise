# PostgreSQL data model

A book represents one edition. A copy represents one physical item. Holds are placed on editions and fulfilled by lending a copy. See the versioned [schema migrations](../migrations).

```mermaid
erDiagram
 readers ||--o{ sessions : authenticates
 readers ||--o{ loans : borrows
 readers ||--o{ reservations : queues
 readers ||--o{ reviews : rates
 readers ||--o{ notices : receives
 readers ||--o{ audits : initiates
 publishers ||--o{ books : publishes
 books ||--o{ book_authors : credits
 authors ||--o{ book_authors : writes
 books ||--o{ book_categories : classified
 categories ||--o{ book_categories : groups
 books ||--o{ copies : stocked
 books ||--o{ reservations : requested
 books ||--o{ reviews : reviewed
 copies ||--o{ loans : circulates
 loans ||--o| fines : incurs
 readers {
  int id PK
  varchar name
  varchar email UK "lowercase index"
  varchar phone
  text password_hash
  int attempts
  timestamptz attempt_window
  text role "Admin, Librarian or Member"
  boolean archived
 }
 sessions {
  uuid token PK
  int reader_id FK
  timestamptz expires
 }
 authors {
  int id PK
  varchar name UK
 }
 categories {
  int id PK
  varchar name UK
 }
 publishers {
  int id PK
  varchar name UK
 }
 books {
  int id PK
  varchar title
  varchar isbn "unique among active editions"
  int publisher_id FK
  varchar cover
  boolean archived
 }
 book_authors {
  int book_id PK,FK
  int author_id PK,FK
 }
 book_categories {
  int book_id PK,FK
  int category_id PK,FK
 }
 copies {
  int id PK
  int book_id FK
 }
 loans {
  int id PK
  int reader_id FK
  int copy_id FK
  date borrowed
  date due
  date returned "nullable"
  boolean renewed
 }
 reservations {
  int id PK
  int reader_id FK
  int book_id FK
  timestamptz created
  boolean closed
 }
 fines {
  int loan_id PK,FK
  int cents
  boolean paid
 }
 reviews {
  int reader_id PK,FK
  int book_id PK,FK
  int stars "1 through 5"
  varchar comment
 }
 notices {
  int id PK
  int reader_id FK
  text en
  text fa
  boolean seen
 }
 audits {
  int id PK
  int reader_id FK
  text action
  int target "action-specific identifier"
  timestamptz at
 }
```

## Invariants

- Partial unique indexes enforce one open loan per copy, one open reservation per reader and edition, and one active edition per ISBN.
- The API creates at least one copy per edition. Existing copy counts may only increase. Authors and categories use many-to-many joins.
- An open loan has no return date. Returning a book after its due date creates one fine. The primary key of the fine is its loan ID.
- Accounts with outstanding loans, reservations or unpaid fees cannot be archived. Archived records remain available to historical joins.
- A reader has one of three fixed roles. A check constraint represents this closed set. Audit target IDs are interpreted by action and do not form a single foreign key.
