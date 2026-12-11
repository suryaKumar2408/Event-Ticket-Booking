import express from "express";
import { authRouter } from "./auth/auth.routes.js";
import { errorHandler } from "./middleware/error-handler.js";

const app = express();

app.use(express.json());
app.get("/api/health", (_request, response) => {
  response.status(200).json({ status: "ok" });
});
app.use("/api/auth", authRouter);
app.use(errorHandler);

export { app };
export default app;
