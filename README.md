# TaskFlow

A role-based task management app. A Spring Boot 3 REST API secured with JWT, backed by PostgreSQL, with a
React + TypeScript Kanban board (`frontend/`, also called TaskBoard-UI) and a React Native mobile app (`mobile/`)
on top of it.

- **Backend:** Java 17, Spring Boot 3, Spring Security (stateless JWT), Spring Data JPA, PostgreSQL, springdoc OpenAPI
- **Frontend:** React 18, TypeScript, React Query, Axios, Tailwind CSS, Vite
- **Mobile:** React Native, Expo, Expo Router, TypeScript, React Query, expo-secure-store ([`mobile/README.md`](mobile/README.md))
- **Tooling:** JUnit 5 + MockMvc integration tests, Vitest, Docker Compose, GitHub Actions

## Run it (Docker, one command)

```bash
docker compose up --build
```

- App: http://localhost:3000
- API docs (Swagger UI): http://localhost:8080/swagger-ui.html
- First admin account: `admin@taskflow.dev` / `Admin@12345` (override with `ADMIN_EMAIL` / `ADMIN_PASSWORD`)

Anyone can sign up; new accounts are `MEMBER`. Log in as the admin and use the **Users** page to promote people
to `MANAGER` or `ADMIN`.

## Run it for development

```bash
# 1. PostgreSQL
docker run -d --name taskflow-db -e POSTGRES_DB=taskflow -e POSTGRES_USER=taskflow \
  -e POSTGRES_PASSWORD=taskflow -p 5432:5432 postgres:16

# 2. Backend (http://localhost:8080)
cd backend && mvn spring-boot:run

# 3. Frontend (http://localhost:5173, proxies /api to :8080)
cd frontend && npm install && npm run dev
```

## Roles

| Capability | MEMBER | MANAGER | ADMIN |
|---|---|---|---|
| See tasks | only tasks assigned to them | all | all |
| Move a task between statuses | only their own | any | any |
| Create / edit / reassign / delete tasks | no | yes | yes |
| Create projects; edit or delete own projects | no | yes | yes (any project) |
| List users | no | yes | yes |
| Change roles, delete users | no | no | yes |

## API (23 endpoints)

Auth is `Authorization: Bearer <access token>`. Access tokens last 15 minutes; refresh tokens last 7 days.
A refresh token cannot be used as an access token, and the reverse.

| Method | Path | Who |
|---|---|---|
| POST | `/api/auth/register` | public |
| POST | `/api/auth/login` | public |
| POST | `/api/auth/refresh` | public (needs refresh token) |
| GET | `/api/users/me` | any user |
| PATCH | `/api/users/me` | any user |
| GET | `/api/users` | manager, admin |
| GET | `/api/users/{id}` | manager, admin |
| PATCH | `/api/users/{id}/role` | admin |
| DELETE | `/api/users/{id}` | admin |
| POST | `/api/projects` | manager, admin |
| GET | `/api/projects` | any user |
| GET | `/api/projects/{id}` | any user |
| PUT | `/api/projects/{id}` | manager, admin (owner or admin) |
| DELETE | `/api/projects/{id}` | manager, admin (owner or admin; blocked while it has tasks) |
| POST | `/api/tasks` | manager, admin |
| GET | `/api/tasks?status=&assigneeId=&projectId=&q=&page=&size=` | any user (members are scoped to their own) |
| GET | `/api/tasks/mine` | any user |
| GET | `/api/tasks/{id}` | any user (members: own tasks only) |
| PUT | `/api/tasks/{id}` | manager, admin |
| PATCH | `/api/tasks/{id}/status` | any user (members: own tasks only) |
| PATCH | `/api/tasks/{id}/assignee` | manager, admin |
| DELETE | `/api/tasks/{id}` | manager, admin |
| GET | `/api/stats/summary` | any user (members see their own numbers) |

## Frontend behaviour

- JWT login and sign-up, with role-aware UI: members get a "My tasks" board; managers and admins get the full
  board, a New task form, reassign and delete controls; admins also get the Users page.
- Kanban board (To Do / In Progress / In Review / Done) with drag-and-drop. A move updates the card at once through
  React Query and rolls back if the API rejects it.
- Expired access tokens are refreshed silently (one refresh shared by all waiting requests) and the failed request
  is retried. If the refresh fails the user is sent to the login page.
- The New task form saves its draft in `sessionStorage`, so a reload or forced re-login does not lose it.

## Mobile app

`mobile/` is an Expo app (Android, iOS and web) on the same API: JWT sign-in with tokens in the device keychain,
silent token refresh, role-based screens, a dashboard, searchable infinite-scroll task list, optimistic status
changes, an offline cache, and create/edit forms for managers.
[Download the Android app](https://expo.dev/accounts/harika56/projects/taskflow-mobile/builds/3e3f604c-2d84-45be-b9f3-1f67427f4a8c) ·
[Live API docs](https://taskflow-api-9wqf.onrender.com/swagger-ui.html) · [Demo video](https://youtube.com/shorts/m5GpGIp5LJA) · [Install the Android app](https://expo.dev/accounts/harika56/projects/taskflow-mobile/builds/3e3f604c-2d84-45be-b9f3-1f67427f4a8c) · [Live API docs](https://taskflow-api-9wqf.onrender.com/swagger-ui.html).
Setup steps are in
[`mobile/README.md`](mobile/README.md).

## Database index

`tasks` has a composite index on `(assignee_id, status)`, which serves the main list query
(`WHERE assignee_id = ? AND status = ?`). Measured on PostgreSQL 16 with 100,000 rows, one list page (page query
plus count query) averaged about 10.8 ms without the index (sequential scan) and about 0.21 ms with it.
Details and the plan output are in [`db/RESULTS.md`](db/RESULTS.md); reproduce with
`psql -d <database> -f db/bench.sql` (it drops and recreates `users` and `tasks`, so use a scratch database).

## Tests

```bash
cd backend && mvn test          # 12 MockMvc integration tests on H2: auth, token types, role rules, filters, stats
cd frontend && npm test         # Vitest: optimistic update, grouping, overdue logic
```

CI (`.github/workflows/ci.yml`) runs both plus a production frontend build on every push.

## Deploying (free tier example: Render)

1. Create a **PostgreSQL** instance. Copy its internal host, database, user and password.
2. Create a **Web Service** from this repo: Environment **Docker**, root directory `backend`. Set
   `DB_URL=jdbc:postgresql://<host>:5432/<database>`, `DB_USER`, `DB_PASSWORD`, a fresh `JWT_SECRET`
   (`openssl rand -base64 48`), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `CORS_ORIGINS=https://<your-frontend-url>`.
3. Create a **Static Site** from this repo: root `frontend`, build command `npm ci && npm run build`, publish
   directory `dist`. Add a rewrite rule `/api/*` to `https://<your-backend-url>/api/*`, and a rewrite
   `/*` to `/index.html` for client-side routing.
4. Open the static site URL and sign in with the admin account.

Free instances sleep when idle, so the first request after a pause can take about a minute.

## Known limitations

- Refresh tokens are stateless, so logging out does not revoke them before they expire (7 days). A token
  deny-list or rotating refresh tokens would fix this.
- Tokens are stored in `localStorage`; an httpOnly cookie would be more resistant to XSS.
- The schema is created by Hibernate (`ddl-auto: update`). A migration tool such as Flyway would be the next step
  for a real deployment.
- No comments, attachments or notifications on tasks.
