import type { RequestHandler, Response } from "express";
import { z } from "zod";
import type { EventInput } from "./event.service.js";
import type { EventSearchFilters } from "./event-search.query.js";
import {
  addEventSeats,
  bookTickets,
  createEvent,
  deleteEvent,
  listUpcomingEvents,
  searchEvents,
  updateEvent,
} from "./event.service.js";

const decimalPrice = z
  .union([z.number().finite(), z.string()])
  .transform((value) => String(value))
  .pipe(z.string().regex(/^\d{1,8}(?:\.\d{1,2})?$/));

const eventSchema = z.object({
  eventCode: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .transform((value) => value.toUpperCase()),
  name: z.string().trim().min(1).max(200),
  venue: z.string().trim().min(1).max(200),
  category: z.enum(["CONCERT", "CONFERENCE", "SPORTS", "THEATRE"]),
  startsAt: z.iso.datetime({ offset: false }),
  ticketPrice: decimalPrice,
  seatsAvailable: z.number().int().min(0),
});

const utcDateFilter = z.string().refine((value) => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsedDate = new Date(`${value}T00:00:00.000Z`);
    return (
      Number.isFinite(parsedDate.getTime()) &&
      parsedDate.toISOString().slice(0, 10) === value
    );
  }

  if (!z.iso.datetime({ offset: false }).safeParse(value).success) {
    return false;
  }

  const parsedDate = new Date(value);
  return (
    Number.isFinite(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === value.slice(0, 10)
  );
});

const searchSchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    venue: z.string().trim().min(1).optional(),
    category: z.enum(["CONCERT", "CONFERENCE", "SPORTS", "THEATRE"]).optional(),
    date_from: utcDateFilter.optional(),
    date_to: utcDateFilter.optional(),
    min_price: z
      .string()
      .regex(/^\d{1,8}(?:\.\d{1,2})?$/)
      .optional(),
    max_price: z
      .string()
      .regex(/^\d{1,8}(?:\.\d{1,2})?$/)
      .optional(),
  })
  .superRefine((filters, context) => {
    if (
      filters.min_price !== undefined &&
      filters.max_price !== undefined &&
      Number(filters.min_price) > Number(filters.max_price)
    ) {
      context.addIssue({
        code: "custom",
        path: ["max_price"],
        message: "max_price must be greater than or equal to min_price",
      });
    }

    if (filters.date_from && filters.date_to) {
      const start = new Date(
        filters.date_from.length === 10
          ? `${filters.date_from}T00:00:00.000Z`
          : filters.date_from,
      );
      const end = new Date(
        filters.date_to.length === 10
          ? `${filters.date_to}T23:59:59.999Z`
          : filters.date_to,
      );
      if (start > end) {
        context.addIssue({
          code: "custom",
          path: ["date_to"],
          message: "date_to must be on or after date_from",
        });
      }
    }
  });

function sendValidationError(
  response: Response,
  issues: z.ZodIssue[],
  message = "Event details are invalid",
): void {
  response.status(400).json({
    error: {
      code: "VALIDATION_ERROR",
      message,
      details: issues.map(({ path, message }) => ({ path, message })),
    },
  });
}

function parseEventInput(body: unknown, response: Response): EventInput | null {
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) {
    sendValidationError(response, parsed.error.issues);
    return null;
  }

  return parsed.data;
}

export const createEventController: RequestHandler = async (
  request,
  response,
  next,
) => {
  const input = parseEventInput(request.body, response);
  if (!input) return;

  try {
    response.status(201).json(await createEvent(input));
  } catch (error) {
    next(error);
  }
};

export const bookTicketsController: RequestHandler = async (
  request,
  response,
  next,
) => {
  const id = z.uuid().safeParse(request.params.id);
  if (!id.success) {
    response.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Event id is invalid",
        details: null,
      },
    });
    return;
  }

  const parsed = z
    .object({ tickets: z.number().int().min(1) })
    .safeParse(request.body);
  if (!parsed.success) {
    sendValidationError(
      response,
      parsed.error.issues,
      "Booking details are invalid",
    );
    return;
  }

  try {
    response
      .status(201)
      .json(
        await bookTickets(id.data, request.auth!.userId, parsed.data.tickets),
      );
  } catch (error) {
    next(error);
  }
};

export const addEventSeatsController: RequestHandler = async (
  request,
  response,
  next,
) => {
  const id = z.uuid().safeParse(request.params.id);
  if (!id.success) {
    response.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Event id is invalid",
        details: null,
      },
    });
    return;
  }

  const parsed = z
    .object({ seats: z.number().int().min(1) })
    .safeParse(request.body);
  if (!parsed.success) {
    sendValidationError(response, parsed.error.issues, "Seat count is invalid");
    return;
  }

  try {
    response.status(200).json(await addEventSeats(id.data, parsed.data.seats));
  } catch (error) {
    next(error);
  }
};

export const updateEventController: RequestHandler = async (
  request,
  response,
  next,
) => {
  const id = z.uuid().safeParse(request.params.id);
  if (!id.success) {
    response.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Event id is invalid",
        details: null,
      },
    });
    return;
  }

  const input = parseEventInput(request.body, response);
  if (!input) return;

  try {
    response.status(200).json(await updateEvent(id.data, input));
  } catch (error) {
    next(error);
  }
};

export const deleteEventController: RequestHandler = async (
  request,
  response,
  next,
) => {
  const id = z.uuid().safeParse(request.params.id);
  if (!id.success) {
    response.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Event id is invalid",
        details: null,
      },
    });
    return;
  }

  try {
    await deleteEvent(id.data);
    response.sendStatus(204);
  } catch (error) {
    next(error);
  }
};

export const listEventsController: RequestHandler = async (
  _request,
  response,
  next,
) => {
  try {
    response.status(200).json(await listUpcomingEvents());
  } catch (error) {
    next(error);
  }
};

export const searchEventsController: RequestHandler = async (
  request,
  response,
  next,
) => {
  const parsed = searchSchema.safeParse(request.query);
  if (!parsed.success) {
    response.status(422).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Event search filters are invalid",
        details: parsed.error.issues.map(({ path, message }) => ({
          path,
          message,
        })),
      },
    });
    return;
  }

  try {
    response
      .status(200)
      .json(await searchEvents(parsed.data as EventSearchFilters));
  } catch (error) {
    next(error);
  }
};
