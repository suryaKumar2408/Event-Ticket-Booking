import { randomBytes, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";

const signingSecret =
  process.env.JWT_SECRET ?? randomBytes(32).toString("base64url");
process.env.JWT_SECRET = signingSecret;

function authorization(role: "USER" | "ADMIN", userId: string): string {
  const token = jwt.sign({ role }, signingSecret, {
    subject: userId,
    expiresIn: "1h",
  });
  return `Bearer ${token}`;
}

async function createUser(role: "USER" | "ADMIN" = "USER") {
  const user = await prisma.user.create({
    data: {
      name: `${role} Test User`,
      email: `${randomUUID()}@example.test`,
      passwordHash: "not-used-by-these-tests",
      role,
    },
  });
  return { user, authorization: authorization(role, user.id) };
}

function eventInput(overrides: Record<string, unknown> = {}) {
  return {
    eventCode: `EVT-${randomUUID()}`,
    name: "Booking Test Event",
    venue: "Civic Hall",
    category: "CONCERT",
    startsAt: "2099-10-12T19:30:00.000Z",
    ticketPrice: "49.95",
    seatsAvailable: 4,
    ...overrides,
  };
}

async function createEvent(overrides: Record<string, unknown> = {}) {
  const { authorization: adminAuthorization } = await createUser("ADMIN");
  const response = await request(app)
    .post("/api/events")
    .set("Authorization", adminAuthorization)
    .send(eventInput(overrides));
  expect(response.status).toBe(201);
  return response.body as { id: string; seatsAvailable: number };
}

async function createStoredEvent(overrides: Record<string, unknown> = {}) {
  const input = eventInput(overrides);
  const event = await prisma.event.create({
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
  return { id: event.id, seatsAvailable: event.seatsAvailable };
}

async function bookingState(eventId: string) {
  const [event, bookings] = await Promise.all([
    prisma.event.findUniqueOrThrow({ where: { id: eventId } }),
    prisma.booking.findMany({ where: { eventId } }),
  ]);
  return { seatsAvailable: event.seatsAvailable, bookings };
}

describe("event bookings", () => {
  it("books tickets with a Decimal total and persists the confirmed booking", async () => {
    const event = await createEvent();
    const { user, authorization: userAuthorization } = await createUser();

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", userAuthorization)
      .send({ tickets: 2 });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      id: expect.any(String),
      userId: user.id,
      eventId: event.id,
      tickets: 2,
      status: "CONFIRMED",
      bookedAt: expect.any(String),
    });
    expect(Number(response.body.totalPrice)).toBe(99.9);

    const booking = await prisma.booking.findUniqueOrThrow({
      where: { id: response.body.id },
    });
    expect(booking.totalPrice.toFixed(2)).toBe("99.90");
    expect((await bookingState(event.id)).seatsAvailable).toBe(2);
  });

  it.each([
    ["missing tickets", {}],
    ["zero tickets", { tickets: 0 }],
    ["negative tickets", { tickets: -1 }],
    ["fractional tickets", { tickets: 2.5 }],
    ["string tickets", { tickets: "2" }],
    ["boolean tickets", { tickets: true }],
  ])("rejects %s without changing seats or bookings", async (_label, body) => {
    const event = await createEvent();
    const { authorization: userAuthorization } = await createUser();

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", userAuthorization)
      .send(body);

    expect(response.status).toBe(400);
    expect(await bookingState(event.id)).toMatchObject({
      seatsAvailable: 4,
      bookings: [],
    });
  });

  it("rejects a request exceeding available seats without changing state", async () => {
    const event = await createEvent({ seatsAvailable: 1 });
    const { authorization: userAuthorization } = await createUser();

    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set("Authorization", userAuthorization)
      .send({ tickets: 2 });

    expect(response.status).toBe(409);
    expect(await bookingState(event.id)).toMatchObject({
      seatsAvailable: 1,
      bookings: [],
    });
  });

  it.each([
    ["past", "2000-01-01T00:00:00.000Z"],
    ["at the current instant", new Date().toISOString()],
  ])(
    "rejects an event starting %s without changing state",
    async (_label, startsAt) => {
      const event = await createStoredEvent({ startsAt });
      const { authorization: userAuthorization } = await createUser();

      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", userAuthorization)
        .send({ tickets: 1 });

      expect(response.status).toBe(409);
      expect(await bookingState(event.id)).toMatchObject({
        seatsAvailable: 4,
        bookings: [],
      });
    },
  );

  it("allows exactly one simultaneous request to claim the last seat", async () => {
    const event = await createEvent({ seatsAvailable: 1 });
    const firstUser = await createUser();
    const secondUser = await createUser();

    const responses = await Promise.all([
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", firstUser.authorization)
        .send({ tickets: 1 }),
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", secondUser.authorization)
        .send({ tickets: 1 }),
    ]);

    expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(await bookingState(event.id)).toMatchObject({
      seatsAvailable: 0,
      bookings: [expect.objectContaining({ tickets: 1, status: "CONFIRMED" })],
    });
  });
});

describe("event seat additions", () => {
  it("allows administrators to atomically add seats", async () => {
    const event = await createEvent({ seatsAvailable: 10 });
    const { authorization: adminAuthorization } = await createUser("ADMIN");

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", adminAuthorization)
      .send({ seats: 50 });

    expect(response.status).toBe(200);
    expect(response.body.seatsAvailable).toBe(60);
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
        .seatsAvailable,
    ).toBe(60);
  });

  it("restricts seat additions to administrators", async () => {
    const event = await createEvent();
    const { authorization: userAuthorization } = await createUser();

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", userAuthorization)
      .send({ seats: 50 });

    expect(response.status).toBe(403);
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
        .seatsAvailable,
    ).toBe(4);
  });

  it.each([
    ["missing seats", {}],
    ["zero seats", { seats: 0 }],
    ["negative seats", { seats: -1 }],
    ["fractional seats", { seats: 2.5 }],
    ["string seats", { seats: "50" }],
    ["boolean seats", { seats: true }],
  ])("rejects %s without changing the seat count", async (_label, body) => {
    const event = await createEvent();
    const { authorization: adminAuthorization } = await createUser("ADMIN");

    const response = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set("Authorization", adminAuthorization)
      .send(body);

    expect(response.status).toBe(400);
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
        .seatsAvailable,
    ).toBe(4);
  });
});

describe("event deletion with bookings", () => {
  it("returns 409 and preserves an event that has any booking", async () => {
    const event = await createEvent();
    const { user } = await createUser();
    await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        tickets: 1,
        totalPrice: "49.95",
      },
    });
    const { authorization: adminAuthorization } = await createUser("ADMIN");

    const response = await request(app)
      .delete(`/api/events/${event.id}`)
      .set("Authorization", adminAuthorization);

    expect(response.status).toBe(409);
    await expect(
      prisma.event.findUniqueOrThrow({ where: { id: event.id } }),
    ).resolves.toBeTruthy();
  });
});
