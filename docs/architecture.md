# Architecture and decisions

ShelfWise runs as a single Rust service. It serves the Vite build and a same-origin JSON API. The static portfolio preview uses separate fictional fixtures and has no connection to the server. No credentials or API keys are bundled into the client.

```mermaid
flowchart LR
 browser[React + TypeScript] -->|Cookie and JSON| api[Axum router]
 api --> auth[Session and role checks]
 auth --> read[Library snapshot]
 auth --> write[Command handler]
 write -->|Transaction| db[(PostgreSQL 17)]
 read --> db
 read --> rank[Recommendation scorer]
 rank --> browser
```

## Use cases

```mermaid
flowchart LR
 member([Member]) --> catalog[Search, reserve and review]
 member --> self[Read own loans and renew]
 staff([Librarian]) --> desk[Check out, return and settle fines]
 staff --> maintain[Maintain members, books and copies]
 staff --> report[Export circulation reports]
 admin([Admin]) --> manage[Create staff and view audit entries]
 admin --> desk
 admin --> maintain
 admin --> report
```

Every signed-in account can also act as a reader. Staff access is enforced by the Rust command handler. A member snapshot restricts profiles, loans and reservations to the current account. Reviews are shared within the library.

## Checkout sequence

```mermaid
sequenceDiagram
 actor L as Librarian
 participant API as Rust API
 participant DB as PostgreSQL
 L->>API: POST /api/actions/issue
 API->>DB: Check session, role and account
 API->>DB: BEGIN and acquire transaction advisory lock
 API->>DB: Read available copies and FIFO holds
 alt Eligible reader and available copy
 API->>DB: Insert loan and close matching hold
 API->>DB: Append notice and audit entry
 API->>DB: COMMIT
 API-->>L: 204
 else Ineligible or already borrowed
 API->>DB: Roll back
 API-->>L: 400 or 409
 end
```

A queue of two readers protects two copies. When a third copy is available, a walk-in may borrow it. Queue order uses reservation IDs. The first free copy is chosen deterministically. A partial unique index protects the invariant even if another writer bypasses the application. The constraint and the application lock solve different problems. The index protects the copy. The lock also protects decisions involving readers, queues and inventory across tables.

A 14-day loan can be renewed once for 14 more days through the due date if nobody is waiting. Returns after the due date cost 25 cents per day. Fees are integers. Archiving preserves historical joins. All writes to circulation data append an audit record in the transaction.

## Why a modular monolith

The reservation check and checkout need one consistent transaction. A single database and one service keep recovery and deployment simple. The current lock serializes every business command in the library. A high-volume version could lock by edition and account in a consistent order, then introduce bounded retries. Keep the database indexes in either design.

The snapshot is useful for small collections. It keeps client search local and minimizes network trips. Response size and the cost of scoring every candidate increase with the collection. A larger system would paginate catalog and loan queries and calculate suggestions asynchronously. The [relational diagram](data-model.md) and [API contract](openapi.json) describe the boundaries.

## Authentication and operations

Sessions use an opaque, randomly generated identifier in an HttpOnly, SameSite=Strict cookie with an eight-hour expiry. Each write needs the X-ShelfWise header. Passwords are processed using Argon2 on a blocking worker. The server reserves a verification attempt atomically. Six consecutive unsuccessful verifications in a five-minute window cause HTTP 429 until the window resets. Successful verification clears the counter. Password changes require the current password and revoke all sessions. The health endpoint executes a database query and returns 200 or 503.

This repository targets a local demo. Its database container initializes a development owner role. Before exposing the API publicly, separate migrations from runtime permissions, use TLS and secure cookies, disable demo access on a clean database, limit requests at the edge, and test restore procedures.

## Recommendation exercise

Run `cargo run --locked --example evaluate`. The [fixture](../examples/evaluate.rs) has 12 fictional items, four subject groups and six synthetic readers. Each fold hides one reader's last positive rating. Other readers retain their ratings. Candidates exclude seen items. Ties preserve catalog order.

| Signal | Precision@2 | Recall@2 |
|---|---:|---:|
| Collaborative | 0.167 | 0.333 |
| Category | 0.417 | 0.833 |
| Equal-weight hybrid | 0.417 | 0.833 |

Precision divides hits by the 12 recommendation slots. Recall divides hits by the six withheld ratings. Category affinity uses cosine similarity between an item's categories and a rating-weighted profile. Collaborative scores use cosine similarity between readers as weights. A first-time reader sees a popularity fallback. Borrowing contributes three out of five when an explicit rating is absent.

The fixture is deliberately small and category-heavy. Five hits in six folds demonstrate the evaluation pipeline. They provide no evidence that the hybrid outperforms category ranking in a real library.
