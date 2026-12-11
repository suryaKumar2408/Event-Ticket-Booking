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

Configure `backend/.env` with `DATABASE_URL` pointing to `event_ticket_booking`, and `backend/.env.test` with `DATABASE_URL` pointing to `event_ticket_booking_test`. Keep credentials local; both files are ignored by Git.

Install backend dependencies and apply the checked-in migration:

```powershell
cd backend
npm install
npm run prisma:generate
npm run prisma:migrate
```

## Development

_To be documented._

## Testing

From `backend/`, run `npm test`. The script deploys migrations using `.env.test`, runs test files serially, verifies it is connected to `event_ticket_booking_test`, and clears public table rows before each test.

## Configuration

Document required environment variables here. Never place real secrets in this repository; use a local environment file and keep it untracked.

## Documentation

See `docs/` for project documentation.