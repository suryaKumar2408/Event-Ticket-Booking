import { Router } from "express";
import {
  createEventController,
  deleteEventController,
  listEventsController,
  updateEventController,
} from "./event.controller.js";
import { authenticate, requireAdmin } from "../middleware/authenticate.js";

export const eventRouter = Router();

eventRouter.get("/", authenticate, listEventsController);
eventRouter.post("/", authenticate, requireAdmin, createEventController);
eventRouter.put("/:id", authenticate, requireAdmin, updateEventController);
eventRouter.delete("/:id", authenticate, requireAdmin, deleteEventController);
