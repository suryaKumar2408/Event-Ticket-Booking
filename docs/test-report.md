# Test and Coverage Report

Captured on 2026-12-12 from the repository's Windows development environment. The output below is transcribed from the actual npm/Prisma/Vitest runs; reported counts and percentages are unchanged.

## Backend Tests

Command: `npm test` from `backend/`.

```text
> event-ticket-booking-backend@1.0.0 test
> npm run test:db:setup && dotenv run -f .env.test -- vitest run --maxWorkers=1 --no-file-parallelism

> event-ticket-booking-backend@1.0.0 test:db:setup
> dotenv run -f .env.test -- prisma migrate deploy

◇ injected env (7) from .env.test
Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
Datasource "db": PostgreSQL database "event_ticket_booking_test", schema "public" at "localhost:5432"

3 migrations found in prisma/migrations

No pending migrations to apply.
◇ injected env (7) from .env.test

RUN  v5.1.2 C:/SuryaShine/Event Ticket Booking/backend

Test Files  25 passed (25)
     Tests  131 passed (131)
  Start at  14:07:35
  Duration  44.46s (tests 55%, import 36%, setup 7%, transform 2%, worker 1%)

    Import  81 modules were evaluated 388 times · 13.84s total, 36% of tracked time
            ~10.95s faster with isolate: false — shared modules are evaluated once per worker instead of once per file
            learn more: https://vitest.dev/guide/improving-performance#test-isolation
```

## Backend Coverage

Command: `npm run test:coverage` from `backend/`.

```text
> event-ticket-booking-backend@1.0.0 test:coverage
> npm run test:db:setup && dotenv run -f .env.test -- vitest run --coverage --maxWorkers=1 --no-file-parallelism

> event-ticket-booking-backend@1.0.0 test:db:setup
> dotenv run -f .env.test -- prisma migrate deploy

◇ injected env (7) from .env.test
Loaded Prisma config from prisma.config.ts.

Prisma schema loaded from prisma\schema.prisma.
Datasource "db": PostgreSQL database "event_ticket_booking_test", schema "public" at "localhost:5432"

3 migrations found in prisma/migrations

No pending migrations to apply.
◇ injected env (7) from .env.test

RUN  v5.1.2 C:/SuryaShine/Event Ticket Booking/backend
Coverage enabled with v8

Test Files  25 passed (25)
     Tests  131 passed (131)
  Start at  14:08:25
  Duration  48.09s (tests 55%, import 35%, setup 6%, worker 2%, transform 1%)

    Import  81 modules were evaluated 388 times · 14.14s total, 35% of tracked time
            ~11.19s faster with isolate: false — shared modules are evaluated once per worker instead of once per file
            learn more: https://vitest.dev/guide/improving-performance#test-isolation

% Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
-------------------|---------|----------|---------|---------|-------------------
All files          |   83.71 |    75.88 |   93.75 |   83.88 |
 src               |      75 |        0 |      50 |      75 |
  server.ts        |       0 |        0 |       0 |       0 | 3-6
 src/auth          |   71.69 |       45 |      75 |   71.69 |
  ...controller.ts |   68.18 |       50 |      50 |   68.18 | ...37-38,48,60-61
  auth.service.ts  |   71.42 |    43.75 |     100 |   71.42 | 22,45,68-85
 src/bookings      |   93.33 |       90 |     100 |   93.33 |
  ...controller.ts |      75 |       50 |     100 |      75 | 13,24-31
 src/db            |   94.11 |       50 |     100 |   94.11 |
  prisma.ts        |      80 |       50 |     100 |      80 | 8
 src/events        |   87.57 |    84.37 |   97.14 |      88 |
  ...controller.ts |   84.61 |    77.27 |     100 |   85.39 | ...50-257,276,305
  event.service.ts |   85.96 |    84.84 |   93.75 |   85.96 | ...91,100,177,205
 ...risma/internal |   73.91 |      100 |     100 |   73.91 |
  ...aceBrowser.ts |       0 |      100 |     100 |       0 | 23-123
 src/middleware    |   78.94 |     72.5 |     100 |   78.94 |
  authenticate.ts  |   77.77 |    78.57 |     100 |   77.77 | 18-19,37-38,53-54
  error-handler.ts |   81.81 |    69.23 |     100 |   81.81 | 18-19
-------------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 83.71% ( 329/393 )
Branches     : 75.88% ( 129/170 )
Functions    : 93.75% ( 60/64 )
Lines        : 83.88% ( 328/391 )
================================================================================
```

## Frontend Tests

Command: `npm test` from `frontend/`.

```text
> frontend@0.0.0 test
> vitest run

RUN  v5.1.2 C:/SuryaShine/Event Ticket Booking/frontend

Test Files  9 passed (9)
     Tests  55 passed (55)
  Start at  14:09:22
  Duration  8.67s (environment 55%, tests 20%, setup 18%, import 5%, transform 1%, worker 1%)
```

## Frontend Coverage Availability

`frontend/package.json` has no coverage script and does not declare `@vitest/coverage-v8`. The standard flag was checked with `npm test -- --coverage` from `frontend/`; no dependency was installed.

```text
> frontend@0.0.0 test
> vitest run --coverage

MISSING DEPENDENCY  Cannot find dependency '@vitest/coverage-v8'
```

This is a tooling limitation, not a frontend test failure. The frontend unit suite above completed successfully; frontend coverage percentages are therefore not available from the current package configuration.
