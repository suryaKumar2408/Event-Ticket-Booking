import { randomBytes, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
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

async function createEvent(overrides: Record<string, unknown> = {}) {
  const { authorization: adminAuthorization } = await createUser("ADMIN");
  const response = await request(app)
    .post("/api/events")
    .set("Authorization", adminAuthorization)
    .send({
      eventCode: `EVT-${randomUUID()}`,
      name: "Booking History Event",
      venue: "Civic Hall",
      category: "CONCERT",
      startsAt: "2099-10-12T19:30:00.000Z",
      ticketPrice: "49.95",
      seatsAvailable: 8,
      ...overrides,
    });
  expect(response.status).toBe(201);
  return response.body as { id: string; name: string; seatsAvailable: number };
}

async function createStoredEvent(
  overrides: { startsAt?: string; seatsAvailable?: number } = {},
) {
  const event = await prisma.event.create({
    data: {
      eventCode: `EVT-${randomUUID()}`,
      name: "Booking History Event",
      venue: "Civic Hall",
      category: "CONCERT",
      startsAt: new Date(overrides.startsAt ?? "2000-01-01T00:00:00.000Z"),
      ticketPrice: "49.95",
      seatsAvailable: overrides.seatsAvailable ?? 8,
    },
  });
  return { id: event.id, name: event.name, seatsAvailable: event.seatsAvailable };
}

async function createBooking(
  userId: string,
  eventId: string,
  overrides: { bookedAt?: Date; tickets?: number } = {},
) {
  return prisma.booking.create({
    data: {
      userId,
      eventId,
      tickets: overrides.tickets ?? 1,
      totalPrice: "49.95",
      bookedAt: overrides.bookedAt,
    },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /api/bookings/me", () => {
  it("requires authentication", async () => {
    const response = await request(app).get("/api/bookings/me");

    expect(response.status).toBe(401);
  });

  it("returns only the user's bookings newest first with event details in one query", async () => {
    const { user, authorization: userAuthorization } = await createUser();
    const otherUser = await createUser();
    const olderEvent = await createEvent({ name: "Older Booking Event" });
    const newerEvent = await createEvent({ name: "Newer Booking Event" });
    const otherEvent = await createEvent({ name: "Other User Event" });

    const olderBooking = await createBooking(user.id, olderEvent.id, {
      bookedAt: new Date("2026-01-01T10:00:00.000Z"),
    });
    const newerBooking = await createBooking(user.id, newerEvent.id, {
      bookedAt: new Date("2026-02-01T10:00:00.000Z"),
    });
    await createBooking(otherUser.user.id, otherEvent.id, {
      bookedAt: new Date("2026-03-01T10:00:00.000Z"),
    });

    const findMany = vi.spyOn(prisma.booking, "findMany");
    const response = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", userAuthorization);

    expect(response.status).toBe(200);
    expect(response.body.map((booking: { id: string }) => booking.id)).toEqual([
      newerBooking.id,
      olderBooking.id,
    ]);
    expect(
      response.body.map(
        (booking: { event: { name: string } }) => booking.event.name,
      ),
    ).toEqual(["Newer Booking Event", "Older Booking Event"]);
    expect(findMany).toHaveBeenCalledTimes(1);
    expect(findMany).toHaveBeenCalledWith({
      where: { userId: user.id },
      orderBy: { bookedAt: "desc" },
      include: { event: true },
    });
  });
});

describe("POST /api/bookings/:id/cancel", () => {
  it("returns a booking-not-found response for a missing booking", async () => {
    const { authorization: userAuthorization } = await createUser();

    const response = await request(app)
      .post(`/api/bookings/${randomUUID()}/cancel`)
      .set("Authorization", userAuthorization);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("BOOKING_NOT_FOUND");
  });

  it.each(["USER", "ADMIN"] as const)(
    "refuses cancellation by a non-owner with role %s",
    async (role) => {
      const owner = await createUser();
      const requester = await createUser(role);
      const event = await createEvent({ seatsAvailable: 7 });
      const booking = await createBooking(owner.user.id, event.id, {
        tickets: 1,
      });

      const response = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set("Authorization", requester.authorization);

      expect(response.status).toBe(403);
      expect(
        await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }),
      ).toMatchObject({ status: "CONFIRMED" });
      expect(
        (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
          .seatsAvailable,
      ).toBe(7);
    },
  );

  it("allows the owner to cancel and returns the booked seats", async () => {
    const owner = await createUser();
    const event = await createEvent({ seatsAvailable: 6 });
    const booking = await createBooking(owner.user.id, event.id, {
      tickets: 2,
    });

    const response = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set("Authorization", owner.authorization);

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("CANCELLED");
    expect(
      (await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }))
        .status,
    ).toBe("CANCELLED");
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
        .seatsAvailable,
    ).toBe(8);
  });

  it("refuses cancellation once the event has started without changing state", async () => {
    const owner = await createUser();
    const event = await createStoredEvent({
      startsAt: "2000-01-01T00:00:00.000Z",
      seatsAvailable: 6,
    });
    const booking = await createBooking(owner.user.id, event.id, {
      tickets: 2,
    });

    const response = await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set("Authorization", owner.authorization);

    expect(response.status).toBe(409);
    expect(
      (await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }))
        .status,
    ).toBe("CONFIRMED");
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
        .seatsAvailable,
    ).toBe(6);
  });

  it("returns seats only once when two cancellation requests race", async () => {
    const owner = await createUser();
    const event = await createEvent({ seatsAvailable: 6 });
    const booking = await createBooking(owner.user.id, event.id, {
      tickets: 2,
    });

    const responses = await Promise.all([
      request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set("Authorization", owner.authorization),
      request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set("Authorization", owner.authorization),
    ]);

    expect(responses.some(({ status }) => status === 200)).toBe(true);
    expect(responses.every(({ status }) => [200, 409].includes(status))).toBe(
      true,
    );
    expect(
      (await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }))
        .status,
    ).toBe("CANCELLED");
    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
        .seatsAvailable,
    ).toBe(8);
  });
});
