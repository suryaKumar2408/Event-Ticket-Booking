# Event Ticket Booking

An event ticket booking application.

## Repository Structure

- `backend/` - Node.js and TypeScript API using Express, Prisma, and PostgreSQL.
- `frontend/` - React application built with Vite and Tailwind CSS.
- `prompts/` - reusable project prompts.
- `docs/` - project documentation.

## Prerequisites

- Node.js 24 and npm.
- PostgreSQL 18.

## Setup

Create separate development and test databases in PostgreSQL:

```sql
CREATE ROLE event_ticket_booking_app LOGIN PASSWORD 'use-a-local-password';
CREATE DATABASE event_ticket_booking OWNER event_ticket_booking_app;
CREATE DATABASE event_ticket_booking_test OWNER event_ticket_booking_app;
```

Configure `backend/.env` with the development database and seed administrator credentials, and `backend/.env.test` with the isolated test database. Keep credentials local; these files are ignored by Git.

Example `backend/.env` values (replace the placeholders locally):

```dotenv
DATABASE_URL="postgresql://event_ticket_booking_app:local-password@localhost:5432/event_ticket_booking?schema=public"
JWT_SECRET="replace-with-a-random-secret-of-at-least-32-characters"
CORS_ORIGIN="http://localhost:5173"
ADMIN_NAME="Demo Administrator"
ADMIN_EMAIL="admin@example.test"
ADMIN_PASSWORD="replace-with-a-strong-local-password"
```

Use the test database URL in `backend/.env.test`, for example `postgresql://event_ticket_booking_app:local-password@localhost:5432/event_ticket_booking_test?schema=public`.

Install backend dependencies and apply the checked-in migration:

```powershell
cd backend
npm install
npm run setup
```

`npm run setup` generates the Prisma client, applies migrations, and seeds the demo administrator and four upcoming sample events. `npm run seed` repeats the migration-and-seed step safely; event codes and administrator email are unique, so rerunning does not duplicate records or overwrite existing event inventory. Configure `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` before seeding.

## Development

Start the API and frontend in separate terminals after setup:

```powershell
cd backend
npm run dev
```

```powershell
cd frontend
npm install
npm run dev
```

The Vite development server proxies `/api` to `http://localhost:3000`.

## Testing

From `backend/`, run `npm test`. The script deploys migrations using `.env.test`, runs test files serially, verifies it is connected to `event_ticket_booking_test`, and clears public table rows before each test.

Run the browser journey after seeding the development database:

```powershell
cd backend
npm run setup
cd ../frontend
npm install
npx playwright install chromium
npm run test:e2e
```

The Playwright configuration starts the API and Vite on dedicated local ports. Its end-to-end test registers a guest, filters for a seeded event, books a ticket, cancels it, and checks that availability is restored.

## Configuration

Never place real secrets in this repository; use local environment files or hosting-provider environment settings.

## Deploy to Render and Vercel

### Render PostgreSQL and API

1. Create a PostgreSQL database in Render. Choose a region near the API service and copy its **internal** connection string for services in the same region.
2. Create a Render **Web Service** from this repository using the Node runtime. Set the root directory to `backend`.
3. Use these commands:

- Build: `npm ci && npm run prisma:generate && npx prisma migrate deploy && npm run build`
- Start: `node dist/src/server.js`

4. Add these environment variables to the API service:

- `DATABASE_URL`: the Render PostgreSQL internal connection string, with `?schema=public` appended if it has no query string.
- `JWT_SECRET`: a unique cryptographically random secret; do not use the example or a checked-in value.
- `CORS_ORIGIN`: the exact production Vercel origin, such as `https://your-ticket-app.vercel.app`, without a trailing slash.
- `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`: administrator credentials used by the one-time seed command. Keep the password private and at least eight characters long.
- `NODE_VERSION`: `24`.

5. After the first deployment, open the API service Shell and run `npm run seed` once to create the demo administrator and sample events. The API health check is available at `https://<your-api>.onrender.com/api/health`.
6. When the Vercel production domain is finalized or changed, update `CORS_ORIGIN` to that exact origin and redeploy the API.

### Vercel frontend

1. Import the repository in Vercel and set the project root directory to `frontend`. Select the Vite framework preset.
2. Set the build command to `npm run build` and output directory to `dist` (install command: `npm ci`).
3. Add `VITE_API_URL` with the API base URL ending in `/api`, for example `https://<your-api>.onrender.com/api`. Do not add a trailing slash.
4. Deploy the project. Set the resulting production origin as Render's `CORS_ORIGIN` and redeploy the API if it changed.
5. For Vercel preview deployments, configure the API CORS origin to the exact preview origin being tested; the API currently accepts one configured origin.

Vite embeds `VITE_API_URL` into the frontend at build time, so redeploy the frontend after changing it. Keep database credentials and `JWT_SECRET` only in Render's environment settings; only the public API URL belongs in Vercel.

## Documentation

See `docs/` for project documentation.