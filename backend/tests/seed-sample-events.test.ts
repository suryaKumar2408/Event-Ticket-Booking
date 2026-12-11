import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db/prisma.js";
import { seedSampleEvents } from "../src/db/seed-sample-events.js";
import { testDatabase } from "./test-database.js";

afterAll(async () => {
  await prisma.$disconnect();
});

describe("sample event seed", () => {
  it("creates upcoming events across categories and venues idempotently", async () => {
    await seedSampleEvents();
    await seedSampleEvents();

    const result = await testDatabase.query<{
      event_code: string;
      category: string;
      venue: string;
      starts_at: Date;
    }>(
      `SELECT "eventCode" AS event_code, category, venue, "startsAt" AS starts_at
       FROM "Event"
       WHERE "eventCode" LIKE 'DEMO-%'
       ORDER BY "eventCode"`,
    );

    expect(result.rows).toHaveLength(4);
    expect(new Set(result.rows.map(({ category }) => category))).toEqual(
      new Set(["CONCERT", "CONFERENCE", "SPORTS", "THEATRE"]),
    );
    expect(new Set(result.rows.map(({ venue }) => venue)).size).toBeGreaterThan(1);
    expect(
      result.rows.every(({ starts_at }) => starts_at.getTime() > Date.now()),
    ).toBe(true);
  });
});