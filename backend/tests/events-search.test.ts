import { randomBytes, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";

const signingSecret =
  process.env.JWT_SECRET ?? randomBytes(32).toString("base64url");
process.env.JWT_SECRET = signingSecret;

const userToken = jwt.sign({ role: "USER" }, signingSecret, {
  subject: randomUUID(),
  expiresIn: "1h",
});

function authorization() {
  return `Bearer ${userToken}`;
}

function eventInput(overrides: Record<string, unknown> = {}) {
  return {
    eventCode: "SEARCH-001",
    name: "Autumn Jazz Night",
    venue: "Civic Hall",
    category: "CONCERT",
    startsAt: "2099-11-30T19:30:00.000Z",
    ticketPrice: "35.00",
    seatsAvailable: 100,
    ...overrides,
  };
}

async function createEvent(overrides: Record<string, unknown> = {}) {
  const response = await request(app)
    .post("/api/events")
    .set(
      "Authorization",
      `Bearer ${jwt.sign({ role: "ADMIN" }, signingSecret, { subject: randomUUID(), expiresIn: "1h" })}`,
    )
    .send(eventInput(overrides));

  expect(response.status).toBe(201);
  return response.body;
}

describe("GET /api/events/search", () => {
  it("requires a logged-in user", async () => {
    const response = await request(app).get("/api/events/search");

    expect(response.status).toBe(401);
  });

  it("treats percent and underscore as literal text characters", async () => {
    await createEvent({ eventCode: "SEARCH-PERCENT", name: "100% Live" });
    await createEvent({ eventCode: "SEARCH-PERCENT-DECOY", name: "100X Live" });
    await createEvent({ eventCode: "SEARCH-UNDERSCORE", name: "Rock_Star" });
    await createEvent({
      eventCode: "SEARCH-UNDERSCORE-DECOY",
      name: "RockAStar",
    });

    const percent = await request(app)
      .get("/api/events/search")
      .query({ name: "100%" })
      .set("Authorization", authorization());
    const underscore = await request(app)
      .get("/api/events/search")
      .query({ name: "Rock_" })
      .set("Authorization", authorization());

    expect(percent.status).toBe(200);
    expect(percent.body.map((event: { name: string }) => event.name)).toEqual([
      "100% Live",
    ]);
    expect(underscore.status).toBe(200);
    expect(
      underscore.body.map((event: { name: string }) => event.name),
    ).toEqual(["Rock_Star"]);
  });

  it("includes the full date_to day through its final instant", async () => {
    await createEvent({
      eventCode: "SEARCH-DAY-END",
      name: "End of Day",
      startsAt: "2099-11-30T23:59:59.999Z",
    });
    await createEvent({
      eventCode: "SEARCH-NEXT-DAY",
      name: "Next Day",
      startsAt: "2099-12-01T00:00:00.000Z",
    });

    const response = await request(app)
      .get("/api/events/search")
      .query({ date_to: "2099-11-30" })
      .set("Authorization", authorization());

    expect(response.status).toBe(200);
    expect(response.body.map((event: { name: string }) => event.name)).toEqual([
      "End of Day",
    ]);
  });

  it("combines name, venue, category, dates, and price filters with AND", async () => {
    await createEvent({
      eventCode: "SEARCH-AND-MATCH",
      name: "Autumn Jazz Night",
      venue: "Grand Hall",
      category: "CONCERT",
      startsAt: "2099-11-30T23:59:59.999Z",
      ticketPrice: "35.00",
    });
    await createEvent({
      eventCode: "SEARCH-AND-VENUE",
      name: "Autumn Jazz Night",
      venue: "Open Arena",
    });
    await createEvent({
      eventCode: "SEARCH-AND-CATEGORY",
      name: "Autumn Jazz Night",
      venue: "Grand Hall",
      category: "THEATRE",
    });
    await createEvent({
      eventCode: "SEARCH-AND-PRICE",
      name: "Autumn Jazz Night",
      venue: "Grand Hall",
      ticketPrice: "75.00",
    });
    await createEvent({
      eventCode: "SEARCH-AND-DATE",
      name: "Autumn Jazz Night",
      venue: "Grand Hall",
      startsAt: "2099-12-01T00:00:00.000Z",
    });

    const response = await request(app)
      .get("/api/events/search")
      .query({
        name: "jazz",
        venue: "hall",
        category: "CONCERT",
        date_from: "2099-11-01",
        date_to: "2099-11-30",
        min_price: "20",
        max_price: "60",
      })
      .set("Authorization", authorization());

    expect(response.status).toBe(200);
    expect(
      response.body.map((event: { eventCode: string }) => event.eventCode),
    ).toEqual(["SEARCH-AND-MATCH"]);
  });

  it.each([
    ["invalid date_from", { date_from: "not-a-date" }],
    ["invalid date_to", { date_to: "2099-02-30" }],
    ["invalid minimum price", { min_price: "-0.01" }],
    ["invalid maximum price", { max_price: "not-a-price" }],
    ["reversed price bounds", { min_price: "50", max_price: "20" }],
    [
      "reversed date bounds",
      { date_from: "2099-12-01", date_to: "2099-11-30" },
    ],
  ])("returns 422 for %s", async (_label, filters) => {
    const response = await request(app)
      .get("/api/events/search")
      .query(filters)
      .set("Authorization", authorization());

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});
