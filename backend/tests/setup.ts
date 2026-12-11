import { afterAll, beforeEach } from "vitest";
import { resetTestDatabase, testDatabase } from "./test-database.js";

beforeEach(async () => {
  await resetTestDatabase();
});

afterAll(async () => {
  await testDatabase.end();
});
