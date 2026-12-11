import type { RequestHandler } from "express";
import { z } from "zod";
import { registerUser } from "./auth.service.js";

const registrationSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.email().trim().max(320),
  password: z.string().min(8),
});

export const registerController: RequestHandler = async (
  request,
  response,
  next,
) => {
  const parsed = registrationSchema.safeParse(request.body);

  if (!parsed.success) {
    response.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Registration details are invalid",
        details: parsed.error.issues.map(({ path, message }) => ({
          path,
          message,
        })),
      },
    });
    return;
  }

  try {
    const result = await registerUser({
      ...parsed.data,
      email: parsed.data.email.toLowerCase(),
    });
    response.status(201).json(result);
  } catch (error) {
    next(error);
  }
};
