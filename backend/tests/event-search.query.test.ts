import { describe, expect, it } from "vitest";

const referenceTime = new Date("2099-01-01T00:00:00.000Z");

async function loadQueryBuilder() {
  const { buildEventSearchWhere } =
    await import("../src/events/event-search.query.js");
  return buildEventSearchWhere;
}

describe("buildEventSearchWhere", () => {
  it("combines upcoming, text, category, date, and Decimal price predicates", async () => {
    const buildEventSearchWhere = await loadQueryBuilder();
    const where = buildEventSearchWhere(
      {
        name: "Jazz",
        venue: "Hall",
        category: "CONCERT",
        date_from: "2099-11-01",
        date_to: "2099-11-30",
        min_price: "20.50",
        max_price: "60",
      },
      referenceTime,
    );

    expect(where).toMatchObject({
      startsAt: {
        gt: referenceTime,
        gte: new Date("2099-11-01T00:00:00.000Z"),
        lt: new Date("2099-12-01T00:00:00.000Z"),
      },
      name: { contains: "Jazz", mode: "insensitive" },
      venue: { contains: "Hall", mode: "insensitive" },
      category: "CONCERT",
    });
    expect(String(where.ticketPrice.gte)).toBe("20.5");
    expect(String(where.ticketPrice.lte)).toBe("60");
  });

  it("escapes SQL LIKE wildcard characters in literal text filters", async () => {
    const buildEventSearchWhere = await loadQueryBuilder();
    const where = buildEventSearchWhere(
      { name: "100%_ Live", venue: "A_B% Hall" },
      referenceTime,
    );

    expect(where.name).toEqual({
      contains: "100\\%\\_ Live",
      mode: "insensitive",
    });
    expect(where.venue).toEqual({
      contains: "A\\_B\\% Hall",
      mode: "insensitive",
    });
  });

  it("uses the next UTC midnight as an exclusive bound for date-only date_to", async () => {
    const buildEventSearchWhere = await loadQueryBuilder();
    const where = buildEventSearchWhere(
      { date_to: "2099-11-30" },
      referenceTime,
    );

    expect(where.startsAt).toEqual({
      gt: referenceTime,
      lt: new Date("2099-12-01T00:00:00.000Z"),
    });
  });

  it("preserves time precision for an ISO date-time date_to", async () => {
    const buildEventSearchWhere = await loadQueryBuilder();
    const where = buildEventSearchWhere(
      { date_to: "2099-11-30T12:30:00.000Z" },
      referenceTime,
    );

    expect(where.startsAt).toEqual({
      gt: referenceTime,
      lte: new Date("2099-11-30T12:30:00.000Z"),
    });
  });
});
