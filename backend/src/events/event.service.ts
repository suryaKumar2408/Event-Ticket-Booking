import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../db/prisma.js";
import {
  buildEventSearchWhere,
  type EventSearchFilters,
} from "./event-search.query.js";

export type EventInput = {
  eventCode: string;
  name: string;
  venue: string;
  category: "CONCERT" | "CONFERENCE" | "SPORTS" | "THEATRE";
  startsAt: string;
  ticketPrice: string;
  seatsAvailable: number;
};

function eventCodeConflict(error: unknown): boolean {
  if (
    typeof error !== "object" ||
    error === null ||
    !("code" in error) ||
    error.code !== "P2002"
  ) {
    return false;
  }

  const metadata =
    "meta" in error && error.meta && typeof error.meta === "object"
      ? (error.meta as { target?: unknown })
      : undefined;
  const target = metadata?.target;
  return target === undefined || JSON.stringify(target).includes("eventCode");
}

function createEventCodeError(): Error & { code: string; status: number } {
  const error = new Error(
    "An event with this event code already exists",
  ) as Error & {
    code: string;
    status: number;
  };
  error.code = "DUPLICATE_EVENT_CODE";
  error.status = 409;
  return error;
}

function eventNotFoundError(): Error & { code: string; status: number } {
  const error = new Error("Event not found") as Error & {
    code: string;
    status: number;
  };
  error.code = "EVENT_NOT_FOUND";
  error.status = 404;
  return error;
}

function eventStartTimeValidationError(): Error & {
  code: string;
  status: number;
  details: { path: string[]; message: string }[];
} {
  const message = "Event start time must be in the future";
  const error = new Error(message) as Error & {
    code: string;
    status: number;
    details: { path: string[]; message: string }[];
  };
  error.code = "VALIDATION_ERROR";
  error.status = 400;
  error.details = [{ path: ["startsAt"], message }];
  return error;
}

function eventBookingConflictError(): Error & { code: string; status: number } {
  const error = new Error("Event is unavailable for booking") as Error & {
    code: string;
    status: number;
  };
  error.code = "EVENT_NOT_AVAILABLE";
  error.status = 409;
  return error;
}

function eventHasBookingsError(): Error & { code: string; status: number } {
  const error = new Error(
    "Event cannot be deleted because it has bookings",
  ) as Error & {
    code: string;
    status: number;
  };
  error.code = "EVENT_HAS_BOOKINGS";
  error.status = 409;
  return error;
}

function mapEventMutationError(error: unknown): never {
  if (eventCodeConflict(error)) {
    throw createEventCodeError();
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2025"
  ) {
    throw eventNotFoundError();
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2003"
  ) {
    throw eventHasBookingsError();
  }

  throw error;
}

function toPrismaData(input: EventInput) {
  return {
    eventCode: input.eventCode,
    name: input.name,
    venue: input.venue,
    category: input.category,
    startsAt: new Date(input.startsAt),
    ticketPrice: new Prisma.Decimal(input.ticketPrice),
    seatsAvailable: input.seatsAvailable,
  };
}

export async function createEvent(input: EventInput) {
  const now = new Date();
  if (new Date(input.startsAt) <= now) {
    throw eventStartTimeValidationError();
  }

  try {
    return await prisma.event.create({ data: toPrismaData(input) });
  } catch (error) {
    mapEventMutationError(error);
  }
}

export async function updateEvent(id: string, input: EventInput) {
  const now = new Date();
  try {
    const existing = await prisma.event.findUnique({
      where: { id },
      select: { startsAt: true },
    });
    if (!existing) {
      throw eventNotFoundError();
    }

    const startsAt = new Date(input.startsAt);
    if (
      startsAt.getTime() !== existing.startsAt.getTime() &&
      startsAt <= now
    ) {
      throw eventStartTimeValidationError();
    }

    return await prisma.event.update({
      where: { id },
      data: toPrismaData(input),
    });
  } catch (error) {
    mapEventMutationError(error);
  }
}

export async function deleteEvent(id: string): Promise<void> {
  try {
    await prisma.$transaction(async (transaction) => {
      const booking = await transaction.booking.findFirst({
        where: { eventId: id },
        select: { id: true },
      });
      if (booking) {
        throw eventHasBookingsError();
      }

      await transaction.event.delete({ where: { id } });
    });
  } catch (error) {
    mapEventMutationError(error);
  }
}

export async function bookTickets(
  eventId: string,
  userId: string,
  tickets: number,
) {
  return prisma.$transaction(async (transaction) => {
    const now = new Date();
    const seatUpdate = await transaction.event.updateMany({
      where: {
        id: eventId,
        seatsAvailable: { gte: tickets },
        startsAt: { gt: now },
      },
      data: { seatsAvailable: { decrement: tickets } },
    });

    if (seatUpdate.count !== 1) {
      const event = await transaction.event.findUnique({
        where: { id: eventId },
        select: { id: true },
      });
      if (!event) {
        throw eventNotFoundError();
      }
      throw eventBookingConflictError();
    }

    const event = await transaction.event.findUniqueOrThrow({
      where: { id: eventId },
      select: { ticketPrice: true },
    });

    return transaction.booking.create({
      data: {
        userId,
        eventId,
        tickets,
        totalPrice: event.ticketPrice.mul(tickets),
      },
    });
  });
}

export async function addEventSeats(eventId: string, seats: number) {
  try {
    return await prisma.event.update({
      where: { id: eventId },
      data: { seatsAvailable: { increment: seats } },
    });
  } catch (error) {
    mapEventMutationError(error);
  }
}

export async function listUpcomingEvents() {
  return prisma.event.findMany({
    where: { startsAt: { gt: new Date() } },
    orderBy: { startsAt: "asc" },
  });
}

export async function searchEvents(filters: EventSearchFilters) {
  return prisma.event.findMany({
    where: buildEventSearchWhere(filters),
    orderBy: { startsAt: "asc" },
  });
}
