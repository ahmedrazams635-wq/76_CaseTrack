# CaseTrack — Legal Case and Practice Management

A full-stack practice management platform for a small law firm: clients, matters, hearings and deadlines, case documents, notes, time recording and a workload dashboard.

**Stack:** Next.js 14 (App Router) + TypeScript · Node.js + Express · MongoDB + Mongoose · JWT · Docker Compose

> All demo data is fictional. CaseTrack is a portfolio project and has not been audited for real client data.

## Features

| Area | Highlights |
|---|---|
| Accounts | Registration with administrator approval, login, logout with token revocation, three roles |
| Clients | Individuals and organisations, multiple contacts, search and type filter |
| Cases | Auto numbering, lead lawyer and team assignment, category, priority, controlled status workflow, change history |
| Schedule | Hearings, appointments and deadlines; month calendar and filterable list view |
| Documents | Upload into case folders; extension, MIME, size and file-signature validation; access-checked download |
| Notes & timeline | Case notes and an activity timeline |
| Time | Minutes, billable flag, rate captured per entry, filtered totals (no payments) |
| Dashboard | Active and urgent cases, upcoming and overdue items, status/category breakdown, workload |

## Roles

| Capability | Administrator | Lawyer | Assistant |
|---|:-:|:-:|:-:|
| Manage users | ✓ | | |
| Create and edit clients and contacts | ✓ | ✓ | ✓ |
| Delete clients (only without cases) | ✓ | | |
| See cases | all | assigned | assigned |
| Create cases | ✓ | ✓ (must be on the case) | |
| Edit case details, status, assignment | ✓ | ✓ assigned | |
| Notes, events, documents, time on a case | ✓ | ✓ assigned | ✓ assigned |
| Edit/delete other people's records | ✓ | lead lawyer | |
| Delete cases (intake or archived) | ✓ | | |

The client directory is visible to all active staff; case information is restricted to case members.
Assistants see only their own time entries.

## Quick start (Docker)

```bash
cp .env.example .env          # set MONGO_PASSWORD and JWT_SECRET
docker compose up --build -d
docker compose exec -e SEED_PASSWORD='ChooseAStrongOne1' api npm run seed:prod
```

Open http://localhost:3000 and sign in with `admin@casetrack.example` and the seed password.
Other demo users: `daniel@`, `mei@` (lawyers), `lucas@`, `priya@casetrack.example` (assistants).
Add `-- --reset` to the seed command to wipe and reseed.

## Local development

Requires Node.js 20.6+ and MongoDB.

```bash
cd backend && cp ../.env.example .env   # set JWT_SECRET and SEED_PASSWORD
npm install && npm run seed && npm run dev
# second terminal
cd frontend && npm install && npm run dev
```

## Tests and checks

```bash
cd backend  && npm test && npm run typecheck
TEST_MONGODB_URI=mongodb://localhost:27017/casetrack_test npm run test:integration   # drops that database
cd ../frontend && npm test && npm run typecheck && npm run build
```

See `PROJECT_REPORT.md` for what has actually been verified.

## API overview (prefix `/api`)

| Resource | Endpoints |
|---|---|
| Health | `GET /health` |
| Auth | `POST /auth/register`, `/auth/login`, `/auth/logout`; `GET /auth/me` |
| Users | `GET /users/staff`; admin: `GET, POST /users`, `PATCH /users/:id` |
| Clients | `GET, POST /clients`; `GET, PATCH, DELETE /clients/:id`; `POST, PATCH, DELETE .../contacts` |
| Cases | `GET, POST /cases`; `GET, PATCH, DELETE /cases/:id`; `GET .../activity`; `GET, POST, DELETE .../notes` |
| Events | `GET, POST /events`; `PATCH, DELETE /events/:id` |
| Documents | `GET, POST /documents`; `GET /documents/:id/download`; `DELETE /documents/:id` |
| Time | `GET, POST /time-entries`; `PATCH, DELETE /time-entries/:id` |
| Dashboard | `GET /dashboard` |

Lists accept `page`, `limit` (max 100), `search` and resource filters. Authenticate with the httpOnly cookie or `Authorization: Bearer <token>`.
Cookie-authenticated writes must send `X-Requested-With: casetrack`.

## Structure

```
backend/src/{config,domain,models,middleware,routes,services,seed}
backend/tests/{unit,integration}
frontend/src/{app,components,lib}
docker-compose.yml
```
