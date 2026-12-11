import { prisma } from "../db/prisma.js";

function bookingNotFoundError(): Error & { code: string; status: number } {
  const error = new Error("Booking not found") as Error & {
    code: string;
    status: number;
  };
  error.code = "BOOKING_NOT_FOUND";
  error.status = 404;
  return error;
}

function bookingForbiddenError(): Error & { code: string; status: number } {
  const error = new Error(
    "Only the booking owner can cancel this booking",
  ) as Error & {
    code: string;
    status: number;
  };
  error.code = "FORBIDDEN";
  error.status = 403;
  return error;
}

function bookingConflictError(): Error & { code: string; status: number } {
  const error = new Error("Booking cannot be cancelled") as Error & {
    code: string;
    status: number;
  };
  error.code = "BOOKING_NOT_CANCELLABLE";
  error.status = 409;
  return error;
}

function eventStartedError(): Error & { code: string; status: number } {
  const error = new Error(
    "Booking cannot be cancelled after the event starts",
  ) as Error & {
    code: string;
    status: number;
  };
  error.code = "EVENT_ALREADY_STARTED";
  error.status = 409;
  return error;
}

export async function listMyBookings(userId: string) {
  return prisma.booking.findMany({
    where: { userId },
    orderBy: { bookedAt: "desc" },
    include: { event: true },
  });
}

export async function cancelBooking(bookingId: string, userId: string) {
  return prisma.$transaction(async (transaction) => {
    const booking = await transaction.booking.findUnique({
      where: { id: bookingId },
      select: {
        id: true,
        userId: true,
        eventId: true,
        tickets: true,
        status: true,
        event: { select: { startsAt: true } },
      },
    });

    if (!booking) {
      throw bookingNotFoundError();
    }
    if (booking.userId !== userId) {
      throw bookingForbiddenError();
    }
    if (booking.event.startsAt <= new Date()) {
      throw eventStartedError();
    }

    const changed = await transaction.booking.updateMany({
      where: { id: bookingId, status: "CONFIRMED" },
      data: { status: "CANCELLED" },
    });
    if (changed.count !== 1) {
      throw bookingConflictError();
    }

    await transaction.event.update({
      where: { id: booking.eventId },
      data: { seatsAvailable: { increment: booking.tickets } },
    });

    return transaction.booking.findUniqueOrThrow({
      where: { id: bookingId },
    });
  });
}
