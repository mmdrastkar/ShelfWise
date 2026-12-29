# API quick reference

The OpenAPI 3 document is available at [docs/openapi.json](openapi.json) and GET /openapi.json. Use a cookie jar. Every POST needs the X-ShelfWise header set to 1. Requests with bodies use application/json. Successful mutations return an empty 204.

~~~sh
# Local demo only. The cookie jar belongs outside the repository.
jar=$(mktemp)
url=http://127.0.0.1:5088/api
curl -fsS "$url/health"
curl -fsS -c "$jar" -H 'Content-Type: application/json' -H 'X-ShelfWise: 1' \
  -d '{"email":"alex@shelfwise.test","demo":true}' "$url/login"
curl -fsS -b "$jar" "$url/library"
curl -fsS -b "$jar" -H 'X-ShelfWise: 1' -X POST "$url/logout"
rm "$jar"
~~~

| Endpoint | Body or result |
|---|---|
| GET /api/session | demo and authenticated flags |
| GET /api/library | me, today, people, books, loans, reservations, reviews, picks, notices, audit |
| POST /api/login | email and password, or a sample account email and demo=true in demo mode |
| POST /api/password | current and password. Sign in again after success |
| POST /api/actions/book | title, isbn, authors, categories, publisher, copies and optional HTTPS cover. Supply id to edit |
| POST /api/actions/user | name, email, phone, role and initial password. Supply id to edit an existing profile |
| POST /api/actions/issue | id of edition and readerId |
| POST /api/actions/renew, return, paid | id of loan |
| POST /api/actions/reserve | id of edition |
| POST /api/actions/cancel | id of reservation |
| POST /api/actions/review | id of edition, stars from 1 to 5 and comment |
| POST /api/actions/archive-book, archive-user | id of target |
| POST /api/actions/seen | empty JSON object |

A rule violation returns 400. Missing authentication returns 401. Forbidden operations return 403. Conflicting changes return 409. Throttling returns 429. Use the error field for localized UI feedback.
