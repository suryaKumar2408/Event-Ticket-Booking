import { describe, expect, it } from "vitest";
import {
  getTestDatabaseName,
  resetTestDatabase,
  testDatabase,
} from "./test-database.js";

describe("test database", () => {
  it("connects to the dedicated test database", async () => {
    await expect(getTestDatabaseName()).resolves.toBe(
      "event_ticket_booking_test",
    );
  });

  it("clears table rows when reset", async () => {
    try {
      await testDatabase.query(
        'CREATE TABLE IF NOT EXISTS "reset_probe" (id SERIAL PRIMARY KEY, value TEXT NOT NULL)',
      );
      await testDatabase.query(
        'INSERT INTO "reset_probe" (value) VALUES ($1)',
        ["temporary"],
      );

      await resetTestDatabase();

      const result = await testDatabase.query<{ count: string }>(
        'SELECT COUNT(*)::text AS count FROM "reset_probe"',
      );
      expect(result.rows[0]?.count).toBe("0");
    } finally {
      await testDatabase.query('DROP TABLE IF EXISTS "reset_probe"');
    }
  });
});
