# Copilot Instructions

## Repository Structure

- `backend/`: Node.js, TypeScript with strict mode, Express, Prisma, PostgreSQL, Vitest, and Supertest.
- `frontend/`: React, Vite, and Tailwind CSS.
- `prompts/`: reusable prompts.
- `docs/`: project documentation.
- Keep backend and frontend responsibilities in their respective areas; do not introduce application code outside these boundaries without a clear need.

## Required TDD Workflow

Apply this sequence separately to every behavior:

1. Write a test that describes the behavior and confirm that it fails for the expected reason. Show the user the failure, then commit only the test with a `test: ...` subject.
2. Write the minimum implementation needed to pass the test. Run the relevant test and then the full test suite. Commit the implementation with a `feat: ...` subject.
3. If a refactor is useful, make it without changing behavior, run the relevant checks, and commit it with a `refactor: ...` subject.

Never write or modify implementation before its failing test has been written and run. Never weaken, delete, skip, or otherwise alter a test just to make it pass. Fix the implementation or clarify the behavior instead.

After each commit, stop and wait for the user's approval before starting the next step or behavior. Do not combine the test and implementation commits, even if the change seems small. Do not make a commit unless the user has approved proceeding to that commit.

## Commit Messages

- Use the required subject prefix: `test:`, `feat:`, or `refactor:`.
- Include a short body describing what was generated or changed.
- After a blank line, make this the final line, exactly:

  `Co-authored-by: GitHub Copilot <AI@users.noreply.github.com>`

- Write the complete commit message to a temporary file outside the repository, then commit with `git commit --cleanup=verbatim -F <file>`.
- Never commit secrets, credentials, private keys, or local environment files.

## Backend Design

- Keep HTTP routes thin: routes map endpoints to controllers, controllers handle HTTP concerns, and services own business rules.
- Use Prisma for database access and keep persistence details out of controllers.
- Use clear, intention-revealing names and follow SOLID principles without adding unnecessary abstractions.
- Add comments to explain why non-obvious behavior exists, not to restate what the code does.
- Return errors as JSON with this shape: `{"error":{"code":"...","message":"...","details":...}}`. Keep the `details` field suitable for the error and avoid exposing secrets or internal implementation details.

## Validation and Security

- Keep TypeScript strict mode enabled in the backend.
- Use Vitest and Supertest for backend tests; run the full relevant suite after implementation changes.
- Do not add secrets to source, tests, documentation, examples, or Git history. Use environment variables and provide only non-secret examples such as `.env.example` when needed.
- Preserve existing user changes and avoid unrelated refactors.