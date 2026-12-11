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
  try {
    return await prisma.event.create({ data: toPrismaData(input) });
  } catch (error) {
    mapEventMutationError(error);
  }
}

export async function updateEvent(id: string, input: EventInput) {
  try {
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
    await prisma.event.delete({ where: { id } });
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
