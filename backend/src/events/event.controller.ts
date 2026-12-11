import type { RequestHandler, Response } from "express";
import { z } from "zod";
import type { EventInput } from "./event.service.js";
import {
  createEvent,
  deleteEvent,
  listUpcomingEvents,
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

function sendValidationError(response: Response, issues: z.ZodIssue[]): void {
  response.status(400).json({
    error: {
      code: "VALIDATION_ERROR",
      message: "Event details are invalid",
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
