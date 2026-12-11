import type { RequestHandler } from "express";
import { z } from "zod";
import { loginUser, registerUser } from "./auth.service.js";

const registrationSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.email().trim().max(320),
  password: z.string().min(8),
});

const loginSchema = z.object({
  email: z.email().trim().max(320),
  password: z.string().min(1),
});

function sendValidationError(
  response: Parameters<RequestHandler>[1],
  issues: z.ZodIssue[],
) {
  response.status(400).json({
    error: {
      code: "VALIDATION_ERROR",
      message: "Authentication details are invalid",
      details: issues.map(({ path, message }) => ({ path, message })),
    },
  });
}

export const registerController: RequestHandler = async (
  request,
  response,
  next,
) => {
  const parsed = registrationSchema.safeParse(request.body);

  if (!parsed.success) {
    sendValidationError(response, parsed.error.issues);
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

export const loginController: RequestHandler = async (
  request,
  response,
  next,
) => {
  const parsed = loginSchema.safeParse(request.body);

  if (!parsed.success) {
    sendValidationError(response, parsed.error.issues);
    return;
  }

  try {
    const result = await loginUser(
      parsed.data.email.toLowerCase(),
      parsed.data.password,
    );
    response.status(200).json(result);
  } catch (error) {
    next(error);
  }
};
