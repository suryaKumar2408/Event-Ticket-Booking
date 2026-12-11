import type { RequestHandler } from "express";
import { z } from "zod";
import { cancelBooking, listMyBookings } from "./booking.service.js";

export const listMyBookingsController: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    response.status(200).json(await listMyBookings(request.auth!.userId));
  } catch (error) {
    next(error);
  }
};

export const cancelBookingController: RequestHandler = async (
  request,
  response,
  next,
) => {
  const id = z.uuid().safeParse(request.params.id);
  if (!id.success) {
    response.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Booking id is invalid",
        details: null,
      },
    });
    return;
  }

  try {
    response
      .status(200)
      .json(await cancelBooking(id.data, request.auth!.userId));
  } catch (error) {
    next(error);
  }
};
