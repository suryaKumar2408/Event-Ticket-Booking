import { randomBytes, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { testDatabase } from "./test-database.js";

const signingSecret =
  process.env.JWT_SECRET ?? randomBytes(32).toString("base64url");
process.env.JWT_SECRET = signingSecret;

function authorization(role: "USER" | "ADMIN"): string {
  const token = jwt.sign({ role }, signingSecret, {
    subject: randomUUID(),
    expiresIn: "1h",
  });
  return `Bearer ${token}`;
}

const adminAuthorization = authorization("ADMIN");
const userAuthorization = authorization("USER");

function eventInput(overrides: Record<string, unknown> = {}) {
  return {
    eventCode: "EVT-100",
    name: "Autumn Concert",
    venue: "Civic Hall",
    category: "CONCERT",
    startsAt: "2099-10-12T19:30:00.000Z",
    ticketPrice: 49.95,
    seatsAvailable: 120,
    ...overrides,
  };
}

async function createEvent(input = eventInput()) {
  return request(app)
    .post("/api/events")
    .set("Authorization", adminAuthorization)
    .send(input);
}

async function createStoredEvent(overrides: Record<string, unknown> = {}) {
  const input = eventInput(overrides);
  return prisma.event.create({
    data: {
      eventCode: input.eventCode as string,
      name: input.name as string,
      venue: input.venue as string,
      category: input.category as "CONCERT" | "CONFERENCE" | "SPORTS" | "THEATRE",
      startsAt: new Date(input.startsAt as string),
      ticketPrice: String(input.ticketPrice),
      seatsAvailable: input.seatsAvailable as number,
    },
  });
}

describe("event management", () => {
  it("restricts event mutations to administrators", async () => {
    const createResponse = await request(app)
      .post("/api/events")
      .set("Authorization", userAuthorization)
      .send(eventInput());
    const updateResponse = await request(app)
      .put(`/api/events/${randomUUID()}`)
      .set("Authorization", userAuthorization)
      .send(eventInput());
    const deleteResponse = await request(app)
      .delete(`/api/events/${randomUUID()}`)
      .set("Authorization", userAuthorization);

    expect(createResponse.status).toBe(403);
    expect(updateResponse.status).toBe(403);
    expect(deleteResponse.status).toBe(403);
  });

  it("creates events with normalized codes and Decimal-safe prices", async () => {
    const response = await createEvent(
      eventInput({ eventCode: "  evt-100  " }),
    );

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      id: expect.any(String),
      eventCode: "EVT-100",
      name: "Autumn Concert",
      venue: "Civic Hall",
      category: "CONCERT",
      startsAt: "2099-10-12T19:30:00.000Z",
      ticketPrice: "49.95",
      seatsAvailable: 120,
    });
  });

  it.each([
    ["a past start time", "2000-01-01T00:00:00.000Z"],
    ["a start time one minute ago", new Date(Date.now() - 60_000).toISOString()],
  ])("rejects event creation with %s", async (_label, startsAt) => {
    const response = await createEvent(eventInput({ startsAt }));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details).toContainEqual({
      path: ["startsAt"],
      message: "Event start time must be in the future",
    });
  });

  it("creates an event with a future start time", async () => {
    const response = await createEvent(
      eventInput({ startsAt: new Date(Date.now() + 60_000).toISOString() }),
    );

    expect(response.status).toBe(201);
  });

  it("rejects updating an event to a past start time", async () => {
    const created = await createEvent();
    const response = await request(app)
      .put(`/api/events/${created.body.id}`)
      .set("Authorization", adminAuthorization)
      .send(eventInput({ startsAt: "2000-01-01T00:00:00.000Z" }));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details).toContainEqual({
      path: ["startsAt"],
      message: "Event start time must be in the future",
    });
  });

  it("allows updating other fields without changing a past start time", async () => {
    const existing = await createStoredEvent({
      eventCode: "EVT-STARTED-UPDATE",
      startsAt: "2000-01-01T00:00:00.000Z",
    });
    const response = await request(app)
      .put(`/api/events/${existing.id}`)
      .set("Authorization", adminAuthorization)
      .send(
        eventInput({
          eventCode: existing.eventCode,
          name: "Renamed Started Event",
          startsAt: existing.startsAt.toISOString(),
        }),
      );

    expect(response.status).toBe(200);
    expect(response.body.name).toBe("Renamed Started Event");
  });

  it("rejects duplicate event codes on create and update with a clear 409", async () => {
    const first = await createEvent(eventInput({ eventCode: "EVT-DUP-1" }));
    const second = await createEvent(eventInput({ eventCode: "EVT-DUP-2" }));
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);

    const duplicateCreate = await createEvent(
      eventInput({ eventCode: " evt-dup-1 " }),
    );
    const duplicateUpdate = await request(app)
      .put(`/api/events/${second.body.id}`)
      .set("Authorization", adminAuthorization)
      .send(eventInput({ eventCode: " EVT-DUP-1 " }));

    expect(duplicateCreate.status).toBe(409);
    expect(duplicateCreate.body.error.message).toMatch(/event code/i);
    expect(duplicateUpdate.status).toBe(409);
    expect(duplicateUpdate.body.error.message).toMatch(/event code/i);
  });

  it.each([
    ["negative seats", { seatsAvailable: -1 }],
    ["fractional seats", { seatsAvailable: 1.5 }],
    ["negative price", { ticketPrice: -0.01 }],
    ["unsupported category", { category: "FESTIVAL" }],
  ])("rejects %s input", async (_label, overrides) => {
    const response = await createEvent(eventInput(overrides));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("requires authentication for listing and serves only upcoming events soonest first", async () => {
    const unauthenticated = await request(app).get("/api/events");
    expect(unauthenticated.status).toBe(401);

    const past = await createStoredEvent({
      eventCode: "EVT-PAST",
      name: "Past Event",
      startsAt: "2000-01-01T00:00:00.000Z",
    });
    const later = await createEvent(
      eventInput({
        eventCode: "EVT-LATER",
        name: "Later Event",
        startsAt: "2099-12-01T00:00:00.000Z",
      }),
    );
    const sooner = await createEvent(
      eventInput({
        eventCode: "EVT-SOONER",
        name: "Sooner Event",
        startsAt: "2099-11-01T00:00:00.000Z",
      }),
    );
    expect([later.status, sooner.status]).toEqual([201, 201]);

    const response = await request(app)
      .get("/api/events")
      .set("Authorization", userAuthorization);

    expect(response.status).toBe(200);
    expect(response.body.map((event: { name: string }) => event.name)).toEqual([
      "Sooner Event",
      "Later Event",
    ]);
  });

  it("updates event details and deletes events as an administrator", async () => {
    const created = await createEvent();
    expect(created.status).toBe(201);

    const updated = await request(app)
      .put(`/api/events/${created.body.id}`)
      .set("Authorization", adminAuthorization)
      .send(eventInput({ name: "Updated Concert", ticketPrice: 59.25 }));
    expect(updated.status).toBe(200);
    expect(updated.body.name).toBe("Updated Concert");
    expect(updated.body.ticketPrice).toBe("59.25");

    const deleted = await request(app)
      .delete(`/api/events/${created.body.id}`)
      .set("Authorization", adminAuthorization);
    expect(deleted.status).toBe(204);
  });

  it("enforces non-negative seat and price checks in PostgreSQL", async () => {
    const created = await createEvent();
    expect(created.status).toBe(201);

    const result = await testDatabase.query<{ definition: string }>(
      `SELECT pg_get_constraintdef(constraint_row.oid) AS definition
       FROM pg_constraint AS constraint_row
       JOIN pg_class AS table_row ON table_row.oid = constraint_row.conrelid
       WHERE table_row.relname = 'Event' AND constraint_row.contype = 'c'`,
    );
    const definitions = result.rows.map(({ definition }) => definition);

    expect(definitions).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/seatsAvailable.*>=.*0/i),
        expect.stringMatching(/ticketPrice.*>=.*0/i),
      ]),
    );
  });
});

beforeAll(async () => {
  await testDatabase.query("SELECT 1");
});
