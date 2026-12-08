# CaseTrack — Project Report

## Goal
A medium-sized, portfolio-quality legal case and practice management platform with role-based access, delivered as a Next.js frontend over an Express REST API with MongoDB.

## Architecture

```
Browser → Next.js (UI, proxies /api) → Express API → MongoDB
                                            └→ upload volume
```

- `domain/` holds framework-free rules (permissions, validation, case workflow, file checks, security, reporting) and is unit tested.
- `routes/` are thin Express handlers; `services/` holds shared case access and activity logic.
- The frontend uses a small set of reusable components (form, table, modal, pagination) across all screens.

## Data model

| Collection | Key relationships |
|---|---|
| users | role, active flag, hourly rate, token version |
| clients → contacts | contact references client |
| cases | references client, lead lawyer, team; embeds change history |
| caseevents | references case and assignee |
| casedocuments | references case and uploader; file on disk under a random name |
| notes, activities | reference case and author/actor |
| timeentries | references case and user; stores the rate at entry time |
| counters | atomic case-number sequence |

## Security
- Salted scrypt password hashes; hashes excluded from queries by default.
- HS256 JWT in an httpOnly, SameSite=Strict cookie; user reloaded per request; logout revokes tokens.
- Self-registration creates an inactive assistant, so nobody can grant themselves a role or access.
- Case membership checked on every case-linked resource; non-members receive 404.
- Whitelisting validator blocks mass assignment and query-operator injection; search input is regex-escaped.
- Custom-header CSRF check, Helmet, CORS allow-list, login and registration rate limits.
- Uploads checked by extension, MIME type, size and signature; stored under random names; served as attachments.

## Verification (3 December 2026, build sandbox)

The sandbox had no package registry access, no MongoDB and no running Docker daemon. Express, Mongoose, multer, jsonwebtoken, Helmet, CORS and Next.js were **not installed**.

| Check | Result |
|---|---|
| Backend unit tests (domain rules, seed consistency) | 17/17 passed |
| Frontend library tests (calendar, formatting, status-rule parity) | 4/4 passed |
| Strict TypeScript check: backend domain, seed data, unit tests | passed |
| TypeScript check: whole backend | incomplete: remaining diagnostics are from the missing packages and their types |
| TypeScript check: frontend, using minimal hand-written React/Next type stubs | passed (not equivalent to checking against official types) |
| UI smoke test: pages bundled with real React, stubbed Next router/link, mock API, Chromium at desktop and mobile widths | 34 checks passed |
| Docker Compose configuration | `docker compose config` resolves (not built or started) |
| API integration tests (`tests/integration`) | skipped, not executed |
| `npm install`, `next build`, Docker image build, live API against MongoDB, seed run | not executed |

**Status: In Progress** until the install, build, integration tests and a live run succeed.

## Known limitations
- Mongoose models, Express routes and the seed script have not run against a real database.
- No lockfiles yet; the first `npm install` creates them (commit them, then switch Dockerfiles to `npm ci`).
- Rate limiting is in memory (single API instance). Uploads use local disk and are not virus scanned.
- Case pickers list the 100 most recently updated cases; client pickers list the first 100 clients.
- No password reset, email notifications or payment processing (out of scope).

## Possible next steps
Reminders for deadlines, conflict-of-interest search, CSV export of time entries, audit log for client records, CI pipeline.
