import { Router } from "express";
import {
  addEventSeatsController,
  bookTicketsController,
  createEventController,
  deleteEventController,
  listEventsController,
  searchEventsController,
  updateEventController,
} from "./event.controller.js";
import { authenticate, requireAdmin } from "../middleware/authenticate.js";

export const eventRouter = Router();

eventRouter.get("/search", authenticate, searchEventsController);
eventRouter.post("/:id/book", authenticate, bookTicketsController);
eventRouter.post(
  "/:id/add-seats",
  authenticate,
  requireAdmin,
  addEventSeatsController,
);
eventRouter.get("/", authenticate, listEventsController);
eventRouter.post("/", authenticate, requireAdmin, createEventController);
eventRouter.put("/:id", authenticate, requireAdmin, updateEventController);
eventRouter.delete("/:id", authenticate, requireAdmin, deleteEventController);
