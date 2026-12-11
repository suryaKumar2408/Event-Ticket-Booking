import { Prisma } from "../generated/prisma/client.js";

export type EventSearchFilters = {
  name?: string;
  venue?: string;
  category?: "CONCERT" | "CONFERENCE" | "SPORTS" | "THEATRE";
  date_from?: string;
  date_to?: string;
  min_price?: string;
  max_price?: string;
};

export type EventSearchWhere = Omit<Prisma.EventWhereInput, "ticketPrice"> & {
  ticketPrice: {
    gte?: Prisma.Decimal;
    lte?: Prisma.Decimal;
  };
};

function parseUtcDate(value: string): Date {
  return new Date(value.length === 10 ? `${value}T00:00:00.000Z` : value);
}

function escapeLikeLiteral(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

function dateToFilter(value: string): { lt: Date } | { lte: Date } {
  if (value.length !== 10) {
    return { lte: parseUtcDate(value) };
  }

  const nextDay = parseUtcDate(value);
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  return { lt: nextDay };
}

export function buildEventSearchWhere(
  filters: EventSearchFilters,
  now: Date = new Date(),
): EventSearchWhere {
  const startsAt: Prisma.DateTimeFilter<"Event"> = { gt: now };

  if (filters.date_from) {
    startsAt.gte = parseUtcDate(filters.date_from);
  }
  if (filters.date_to) {
    Object.assign(startsAt, dateToFilter(filters.date_to));
  }

  const where: EventSearchWhere = { startsAt, ticketPrice: {} };

  if (filters.name) {
    where.name = {
      contains: escapeLikeLiteral(filters.name),
      mode: "insensitive",
    };
  }
  if (filters.venue) {
    where.venue = {
      contains: escapeLikeLiteral(filters.venue),
      mode: "insensitive",
    };
  }
  if (filters.category) {
    where.category = filters.category;
  }
  where.ticketPrice = {
    ...(filters.min_price
      ? { gte: new Prisma.Decimal(filters.min_price) }
      : {}),
    ...(filters.max_price
      ? { lte: new Prisma.Decimal(filters.max_price) }
      : {}),
  };

  return where;
}
