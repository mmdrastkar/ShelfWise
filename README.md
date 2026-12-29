# ShelfWise

A bilingual lending desk for small libraries. Built with Rust, Axum, PostgreSQL 17, React and TypeScript.

Built by **[Mohammad Rastkar](https://github.com/mmdrastkar)** · **[Kyden Studio](https://www.instagram.com/kydenstudio/)**

[Explore the read-only demo](https://mmdrastkar.github.io/ShelfWise/) using fictional data. Choose a role to explore the interface. For persistent changes, run the full application locally.

[Architecture](docs/architecture.md) · [ER diagram](docs/data-model.md) · [API guide](docs/api.md) · [OpenAPI](docs/openapi.json) · [MIT license](LICENSE)

![The circulation desk orders open loans by due date](docs/overview.png)

## Try it locally

Use Docker with Compose v2. The first build compiles the Rust server and the web client. Ports 5088 and 15439 bind to loopback.

**Windows PowerShell**

~~~powershell
./setup.ps1 -Demo
~~~

**Linux or macOS**

~~~sh
# Run once in a fresh checkout. Keep the generated .env private.
test -e .env || printf 'DB_PASSWORD=Pg%s\nSEED_PASSWORD=Lib%s\nDEMO=true\n' "$(openssl rand -hex 20)" "$(openssl rand -hex 20)" > .env
docker compose up -d --build
~~~

Open [127.0.0.1:5088](http://127.0.0.1:5088). In demo mode, choose **Admin**, **Librarian**, or **Member**. All sample people are fictional. Stop the services with `docker compose down` to retain the database volume.

For an empty library, omit `-Demo` on Windows or set `DEMO=false` before the first launch. Use `admin@shelfwise.test` and the local `SEED_PASSWORD`. The setup script preserves an existing .env file. Changing the seed settings never resets an existing administrator password or replaces an existing catalog.

## What to try

1. Sign in as a member. Search the catalog by author, category or ISBN, reserve a title, and rate a book.
2. Switch to the librarian account. Inspect the reservation queue, issue a copy to its reader, then confirm the hold disappeared.
3. Try to lend the last available copy to two readers at once. The [concurrency test](frontend/e2e/library.spec.ts) does this with parallel HTTP requests.
4. Return an overdue copy. The desk records a fee in cents. Staff can mark it paid manually. No money is transferred.
5. Sign in as an administrator to inspect the audit log. Reports include monthly circulation, utilization, return punctuality and spreadsheet export. Print reports to save a PDF.

| Permission | Member | Librarian | Admin |
|---|:---:|:---:|:---:|
| Read the catalog, review, reserve, renew own loans | ✓ | ✓ | ✓ |
| Inspect all loans, check out and return copies | | ✓ | ✓ |
| Maintain books and member profiles | | ✓ | ✓ |
| Record payments and export reports | | ✓ | ✓ |
| Manage staff and view the audit log | | | ✓ |

English and Persian layouts support both reading directions. Light and dark themes are saved locally. Dates are stored as calendar days and rendered with the selected locale. Monthly reports group by Gregorian month.

<details>
<summary>Sign-in and mobile views</summary>

![Sign-in page](docs/sign-in.png)
<img src="docs/mobile-fa.png" width="320" alt="Persian member dashboard on a narrow screen">

</details>

## Development

Use a stable Rust toolchain supporting edition 2024, PostgreSQL 17, Node 24 and pnpm 11.25.0. The server reads environment variables from its process. Compose passes them automatically. For native development, export the variables in your private .env first.

~~~sh
docker compose up -d --wait postgres
(cd frontend && pnpm install --frozen-lockfile && pnpm build)
cargo run --locked
~~~

Run `cargo test --locked` for policy and ranking tests. For browser tests, start a separate demo instance on a disposable database. This suite creates and archives records.

~~~sh
docker compose exec postgres createdb -U shelfwise shelfwise_test
TEST_DB=true DEMO=true LISTEN=127.0.0.1:5089 cargo run --locked
# In another terminal with Chrome installed
cd frontend
pnpm test
~~~

The test database only needs to be created once. CI uses a fresh PostgreSQL volume and Chromium. [Versioned migrations](migrations) run automatically. The server exposes the API contract at `/openapi.json`.

## Scope

ShelfWise is a single-library portfolio application. The API serves a complete role-filtered snapshot, and writes take a short transaction-scoped lock. See the [trade-offs](docs/architecture.md) before adapting it for a larger deployment. Keep the demo on a trusted local machine. Demo sign-in intentionally bypasses passwords for the three sample accounts. Public hosting would require separate infrastructure, HTTPS, secure cookies, a restricted database role, edge request limits and a recovery process.
