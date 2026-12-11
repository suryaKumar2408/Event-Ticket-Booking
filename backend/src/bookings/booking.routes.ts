import { Router } from "express";
import {
  cancelBookingController,
  listMyBookingsController,
} from "./booking.controller.js";
import { authenticate } from "../middleware/authenticate.js";

export const bookingRouter = Router();

bookingRouter.get("/me", authenticate, listMyBookingsController);
bookingRouter.post("/:id/cancel", authenticate, cancelBookingController);
