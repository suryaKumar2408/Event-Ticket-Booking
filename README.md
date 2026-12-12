# Event Ticket Booking

A full-stack event ticket booking platform with a React client and a TypeScript/Express API backed by PostgreSQL. Users can discover upcoming events, reserve seats, manage bookings, and view ticket-style event artwork. Administrators manage events and inventory through a role-protected workspace.

## Live Deployment

- Frontend: [https://event-ticket-booking-delta.vercel.app](https://event-ticket-booking-delta.vercel.app)
- Backend API: [https://event-ticket-booking-vzbd.onrender.com](https://event-ticket-booking-vzbd.onrender.com)
- Health check: [https://event-ticket-booking-vzbd.onrender.com/api/health](https://event-ticket-booking-vzbd.onrender.com/api/health)

## Demo Accounts

Use these on the live site: https://event-ticket-booking-delta.vercel.app

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@example.com` | `AdminPassword123!` |
| User | Register your own account on the Create account page | |

These credentials are for demonstration only. After signing in as the admin, an **Admin** link appears in the top navigation. It opens `/admin/events`, where you can add, edit and delete events and add seats.

Registering always creates a normal user. Administrators come only from the seed script (`npm run seed` in `backend/`, using the `ADMIN_*` values in `backend/.env`).

## Features

- JWT-based registration and login, with `USER` and `ADMIN` roles enforced by backend middleware.
- Upcoming-event search by name, venue, category, date range, and price range; filters are reflected in the browser URL.
- Transactional ticket booking that checks and decrements available seats in the database as part of the same transaction that creates the booking.
- Booking history and cancellation, including ownership, event-start-time, and booking-status conflict checks.
- Admin event creation, editing, deletion, and additional seat-capacity management.
- Ticket-stub presentation with locally served SVG artwork for event categories.
- Optional flashlight cursor mode and glass-shatter page transitions; the motion effects respect reduced-motion preferences.

## Architecture and Tech Stack

### Repository Layout

| Directory   | Responsibility                                                                   |
| ----------- | -------------------------------------------------------------------------------- |
| `backend/`  | Express API, Prisma schema/migrations, seed scripts, and Vitest/Supertest tests. |
| `frontend/` | React/Vite application, UI tests, and Playwright browser tests.                  |
| `docs/`     | Project documentation and generated test report.                                 |
| `prompts/`  | Reusable project prompts.                                                        |
| `.github/`  | Repository-specific Copilot instructions and workflow configuration.             |

### Declared Package Versions

Package versions and ranges below are quoted from the two `package.json` files, not inferred installed versions. The local/deployment setup baseline is Node.js 24 and PostgreSQL 18; the backend manifest does not declare a Node.js `engines` field.

| Area     | Package                       | Declared version      |
| -------- | ----------------------------- | --------------------- |
| Backend  | TypeScript                    | `6.0.3`               |
| Backend  | Express                       | `5.3.0`               |
| Backend  | Prisma CLI and client         | `7.10.1`              |
| Backend  | PostgreSQL driver (`pg`)      | `8.23.1`              |
| Backend  | Zod                           | `4.6.7`               |
| Backend  | Vitest / V8 coverage provider | `5.1.2` / `5.1.2`     |
| Frontend | React / React DOM             | `^19.3.1` / `^19.3.1` |
| Frontend | React Router DOM              | `^7.18.7`             |
| Frontend | Vite                          | `^8.4.0`              |
| Frontend | Tailwind CSS                  | `^4.3.5`              |
| Frontend | TypeScript                    | `~6.0.3`              |
| Frontend | Vitest                        | `^5.1.2`              |
| Frontend | Playwright                    | `^1.66.0`             |

The API uses Prisma's PostgreSQL provider and `@prisma/adapter-pg`. The backend exposes `/api`; the Vite development server proxies that prefix to `http://localhost:3000`.

## Local Setup

### Prerequisites

- Node.js 24 and npm.
- PostgreSQL 18, with separate development and test databases.
- A local `backend/.env` and `backend/.env.test`; do not commit credentials.

Create the local role and databases in PostgreSQL, changing the local password as appropriate:

```sql
CREATE ROLE event_ticket_booking_app LOGIN PASSWORD 'use-a-local-password';
CREATE DATABASE event_ticket_booking OWNER event_ticket_booking_app;
CREATE DATABASE event_ticket_booking_test OWNER event_ticket_booking_app;
```

### Backend

1. Create `backend/.env` using the variables in [Backend Environment Variables](#backend-environment-variables). Use the development database URL.
2. Create `backend/.env.test` with the test database URL and a test-only `JWT_SECRET`.
3. Install dependencies, generate the Prisma client, apply migrations, and seed the local admin and sample events:

```powershell
cd backend
npm install
npm run setup
```

`npm run setup` runs `prisma:generate` followed by `seed`. The seed script applies migrations and then runs the admin and sample-event seeders. To apply migrations and seed again later, use `npm run seed`.

### Frontend

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

The Vite server prints its local URL when it starts. Its `/api` requests are proxied to the backend at `http://localhost:3000` by default. Start the API separately:

```powershell
cd backend
npm run dev
```

### Backend Environment Variables

Example values below are placeholders; replace local credentials and secrets. `DATABASE_URL` must point at the intended database.

| Variable         | Required           | Description                                                                               | Safe example                                                                                             |
| ---------------- | ------------------ | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`   | Yes                | PostgreSQL connection string used by Prisma.                                              | `postgresql://event_ticket_booking_app:local-password@localhost:5432/event_ticket_booking?schema=public` |
| `JWT_SECRET`     | Yes                | Secret used to sign and verify JWTs. Use a unique random value of at least 32 characters. | `replace-with-a-random-secret-of-at-least-32-characters`                                                 |
| `JWT_EXPIRES_IN` | No                 | JWT lifetime; the service defaults to `1h`.                                               | `1h`                                                                                                     |
| `CORS_ORIGIN`    | For browser access | Exact allowed frontend origin.                                                            | `http://localhost:5173`                                                                                  |
| `PORT`           | No                 | API listener port; defaults to `3000`.                                                    | `3000`                                                                                                   |
| `ADMIN_NAME`     | For admin seeding  | Name written for the seeded administrator (1-120 characters after trimming).              | `Demo Administrator`                                                                                     |
| `ADMIN_EMAIL`    | For admin seeding  | Administrator email; normalized to lowercase.                                             | `admin@example.test`                                                                                     |
| `ADMIN_PASSWORD` | For admin seeding  | Seed password, at least 8 characters.                                                     | `replace-with-a-strong-local-password`                                                                   |

For `backend/.env.test`, use the same variable names as needed by the tests, but point `DATABASE_URL` to `event_ticket_booking_test`. The backend test script explicitly loads this file and applies migrations before running Vitest.

### Frontend Environment Variables

| Variable       | Required | Description                                                                                 | Safe example                |
| -------------- | -------- | ------------------------------------------------------------------------------------------- | --------------------------- |
| `VITE_API_URL` | No       | API base URL, including `/api`. The frontend defaults to the relative path `/api` if unset. | `http://localhost:3000/api` |

Vite embeds this value at build time. For a deployed frontend, set it to `https://event-ticket-booking-vzbd.onrender.com/api` in the hosting environment.

### Create an Admin User

Set these values in `backend/.env` before seeding:

```dotenv
ADMIN_NAME="Demo Administrator"
ADMIN_EMAIL="admin@example.test"
ADMIN_PASSWORD="replace-with-a-strong-local-password"
```

Then run from `backend/`:

```powershell
npm run seed
```

That script runs Prisma migrations and then `prisma/seed.ts`, which calls `seedAdmin()` and `seedSampleEvents()`. The admin seeder validates the values, hashes the password, and upserts an `ADMIN` account by email; it does not overwrite an existing account's details on rerun.

## API Reference

All paths below are relative to the API origin and include the `/api` prefix. Unless marked Public, send `Authorization: Bearer <JWT>`. Successful response bodies are JSON except for the `204` delete response. Invalid input uses the shared JSON error envelope; authorization, missing records, and conflicts use the indicated HTTP status.

Any route can also return `500` for an unexpected server error. Malformed JSON request bodies return `400` with code `INVALID_JSON`.

| Method and path                  | Auth                       | Request body / query                                                                                                                                                             | Success and notable errors                                                                                          | Example request                                                                                                                                                                                                                                                                                                                              |
| -------------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/health`                | Public                     | None                                                                                                                                                                             | `200` health JSON.                                                                                                  | `curl https://event-ticket-booking-vzbd.onrender.com/api/health`                                                                                                                                                                                                                                                                             |
| `POST /api/auth/register`        | Public                     | JSON: `name`, `email`, `password` (password minimum 8 characters).                                                                                                               | `201`; `400` invalid input; `409` email already registered.                                                         | `curl -X POST https://event-ticket-booking-vzbd.onrender.com/api/auth/register -H "Content-Type: application/json" -d '{"name":"Taylor Guest","email":"taylor@example.test","password":"safe-example-password"}'`                                                                                                                            |
| `POST /api/auth/login`           | Public                     | JSON: `email`, `password`.                                                                                                                                                       | `200`; `400` invalid input; `401` invalid credentials.                                                              | `curl -X POST https://event-ticket-booking-vzbd.onrender.com/api/auth/login -H "Content-Type: application/json" -d '{"email":"taylor@example.test","password":"safe-example-password"}'`                                                                                                                                                     |
| `GET /api/events`                | User or Admin              | None; returns upcoming events.                                                                                                                                                   | `200`; `401` missing/invalid token.                                                                                 | `curl https://event-ticket-booking-vzbd.onrender.com/api/events -H "Authorization: Bearer $TOKEN"`                                                                                                                                                                                                                                           |
| `GET /api/events/search`         | User or Admin              | Optional query: `name`, `venue`, `category` (`CONCERT`, `CONFERENCE`, `SPORTS`, `THEATRE`), `date_from`, `date_to` (UTC date or ISO datetime), `min_price`, `max_price`.         | `200`; `401`; `422` invalid filters or reversed ranges.                                                             | `curl -G https://event-ticket-booking-vzbd.onrender.com/api/events/search -H "Authorization: Bearer $TOKEN" --data-urlencode "name=Live" --data-urlencode "category=CONCERT" --data-urlencode "date_from=2030-01-01" --data-urlencode "min_price=10" --data-urlencode "max_price=80"`                                                        |
| `POST /api/events/:id/book`      | User or Admin              | JSON: `tickets` (positive integer).                                                                                                                                              | `201`; `400` invalid id/body; `401`; `404` missing event; `409` event unavailable or insufficient seats.            | `curl -X POST https://event-ticket-booking-vzbd.onrender.com/api/events/$EVENT_ID/book -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"tickets":2}'`                                                                                                                                                             |
| `GET /api/bookings/me`           | User or Admin              | None.                                                                                                                                                                            | `200`; `401`.                                                                                                       | `curl https://event-ticket-booking-vzbd.onrender.com/api/bookings/me -H "Authorization: Bearer $TOKEN"`                                                                                                                                                                                                                                      |
| `POST /api/bookings/:id/cancel`  | User or Admin (owner only) | None.                                                                                                                                                                            | `200`; `400` invalid id; `401`; `403` not booking owner; `404`; `409` already non-cancellable or event has started. | `curl -X POST https://event-ticket-booking-vzbd.onrender.com/api/bookings/$BOOKING_ID/cancel -H "Authorization: Bearer $TOKEN"`                                                                                                                                                                                                              |
| `POST /api/events`               | Admin                      | JSON event: `eventCode`, `name`, `venue`, `category`, `startsAt` (ISO datetime without offset; must be in the future), `ticketPrice` (up to 2 decimal places), `seatsAvailable` (non-negative integer). | `201`; `400` invalid input or `startsAt` not in the future (`VALIDATION_ERROR`); `401`; `403`; `409` duplicate event code. | `curl -X POST https://event-ticket-booking-vzbd.onrender.com/api/events -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" -d '{"eventCode":"DEMO-2030","name":"Demo Show","venue":"Main Hall","category":"CONCERT","startsAt":"2030-06-15T19:00:00","ticketPrice":"25.00","seatsAvailable":100}'` |
| `PUT /api/events/:id`            | Admin                      | Same full event object as create. `startsAt` may remain unchanged for an event that has already started; a changed value must be in the future. | `200`; `400` invalid input or changed `startsAt` not in the future (`VALIDATION_ERROR`); `401`; `403`; `404`; `409` duplicate event code. | `curl -X PUT https://event-ticket-booking-vzbd.onrender.com/api/events/$EVENT_ID -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" -d '{"eventCode":"DEMO-2030","name":"Updated Demo Show","venue":"Main Hall","category":"CONCERT","startsAt":"2030-06-15T19:00:00","ticketPrice":"27.00","seatsAvailable":100}'` |
| `POST /api/events/:id/add-seats` | Admin                      | JSON: `seats` (positive integer).                                                                                                                                                | `200`; `400`; `401`; `403`; `404`.                                                                                  | `curl -X POST https://event-ticket-booking-vzbd.onrender.com/api/events/$EVENT_ID/add-seats -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" -d '{"seats":20}'`                                                                                                                                                   |
| `DELETE /api/events/:id`         | Admin                      | None.                                                                                                                                                                            | `204`; `400`; `401`; `403`; `404`; `409` event has bookings.                                                        | `curl -X DELETE https://event-ticket-booking-vzbd.onrender.com/api/events/$EVENT_ID -H "Authorization: Bearer $ADMIN_TOKEN"`                                                                                                                                                                                                                 |

For successful registration or login, the JSON response contains `token` and a public `user` object (`id`, `name`, and `role`). Error responses use `{ "error": { "code": "...", "message": "...", "details": ... } }`. IDs in path examples are UUIDs.

## Design Decisions and Trade-offs

- **Transactional seat reservation:** booking performs a conditional database update that decrements inventory only when enough seats remain and the event is upcoming, then creates the booking in the same Prisma transaction. This makes the inventory check and reservation atomic under concurrent requests. Cancellation also changes booking status and restores seats in one transaction.
- **Zod request validation:** request bodies and search parameters are parsed at controller boundaries, with explicit field constraints and consistent validation errors before service logic runs.
- **JWT middleware and roles:** signed tokens carry the user ID as `sub` and the role as a claim. Authentication verifies the bearer token; `requireAdmin` separately protects management routes. This keeps role checks on the API rather than relying on client-side navigation guards.
- **Price filter inputs:** the dashboard uses whole-unit number inputs (`step="1"`) for straightforward price entry. The API accepts decimal bounds to two places, and Prisma compares them as `Decimal`, avoiding floating-point price comparisons.
- **Offline category artwork:** ticket category art is served from the frontend's local `public/events/*.svg` assets. This avoids a runtime image service dependency and keeps the UI artwork available without a third-party request.
- **CSS-led micro-interactions:** the ambient ticket highlight, flashlight overlay, and glass-shatter treatment are implemented with CSS and small React state/route components rather than an animation runtime. They avoid an additional animation dependency; reduced-motion preferences disable the motion effects.

## Tests

Run the backend tests from `backend/`:

```powershell
npm test
npm run test:coverage
```

Both commands run `test:db:setup` first, which deploys migrations using `backend/.env.test`; Vitest then runs serially with one worker and no file parallelism. The coverage script adds Vitest's V8 coverage collection.

Run frontend unit/component tests from `frontend/`:

```powershell
npm test
```

The frontend `package.json` currently has no coverage script and does not declare a Vitest coverage provider, so there is no verified frontend coverage command at this revision.

Run the Playwright browser test after configuring and seeding the backend development database. From `frontend/`:

```powershell
npx playwright install chromium
npm run test:e2e
```

The Playwright configuration starts the API on port `3010` and the Vite app on port `4173`. The browser test exercises registration, event search, booking, cancellation, and restored availability.

The latest captured test and coverage command output is recorded in [docs/test-report.md](docs/test-report.md).



## Screenshots

### Login & Showcase
![Login Page](docs/screenshots/login.png)

### Events Dashboard & Physical Ticket Cards
![Events Dashboard](docs/screenshots/dashboard.png)

### Flashlight Cursor Mode
![Flashlight Mode](docs/screenshots/flashlight.png)

### My Bookings
![My Bookings](docs/screenshots/bookings.png)

### Admin Event Management
![Admin Dashboard](docs/screenshots/admin.png)

## My AI Usage

GitHub Copilot was used throughout the project as a pair-programming assistant under a strict test-driven development (TDD) workflow:

| Work area | Where GitHub Copilot was used | Personal reflection notes |
| :--- | :--- | :--- |
| TDD test scaffolding | Generated failing Vitest and Supertest suites (`tests/*.test.ts` and `src/**/*.test.tsx`) before writing implementation code. | Writing failing tests first forced clear API contracts and caught edge cases early, such as concurrent seat booking conflicts and date/price filter validation. |
| Backend API implementation | Assisted with Express controllers, Zod validation schemas, JWT auth middleware, and Prisma transactional queries (`auth`, `events`, `bookings`). | Reviewing every generated Prisma query ensured atomic seat decrements and prevented overselling or cancelling past events. |
| Frontend UI and visual micro-interactions | Built React + Vite + Tailwind pages (`DashboardPage`, `MyBookingsPage`, `AuthLayout`), physical ticket-stub CSS silhouettes, local category SVG artwork, Flashlight cursor mode, and Glass-Shatter route transitions. | Iterating with visual reference screenshots helped eliminate generic UI boilerplate and keep all custom effects accessible and responsive down to 360px. |
| CI and E2E setup | Configured the GitHub Actions workflow (`.github/workflows/ci.yml`), idempotent database seeder (`prisma/seed.ts`), and Playwright E2E flow (`e2e/booking-flow.spec.ts`). | Having an automated end-to-end test covering registration, event search, booking, and cancellation made refactoring the UI safe and fast. |
| Verification | Executed Vitest unit/integration runs, coverage reports (`docs/test-report.md`), ESLint checks, and production builds across `backend/` and `frontend/`. | Manually verifying live behavior in the browser and on Render/Vercel alongside automated tests caught production build and CORS environment nuances. |
