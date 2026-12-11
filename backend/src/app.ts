import express from "express";
import cors from "cors";
import { authRouter } from "./auth/auth.routes.js";
import { bookingRouter } from "./bookings/booking.routes.js";
import { eventRouter } from "./events/event.routes.js";
import { errorHandler } from "./middleware/error-handler.js";

const app = express();

app.use(cors({ origin: process.env.CORS_ORIGIN }));
app.use(express.json());
app.get("/api/health", (_request, response) => {
  response.status(200).json({ status: "ok" });
});
app.use("/api/auth", authRouter);
app.use("/api/bookings", bookingRouter);
app.use("/api/events", eventRouter);
app.use(errorHandler);

export { app };
export default app;
