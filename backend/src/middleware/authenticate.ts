import type { RequestHandler } from "express";
import jwt, { type JwtPayload } from "jsonwebtoken";
import type { AuthenticatedUser } from "../auth/authenticated-user.js";

function sendUnauthorized(response: Parameters<RequestHandler>[1]): void {
  response.status(401).json({
    error: {
      code: "UNAUTHORIZED",
      message: "Authentication required",
      details: null,
    },
  });
}

export const authenticate: RequestHandler = (request, response, next) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    next(new Error("JWT_SECRET is required to verify authentication tokens"));
    return;
  }

  const authorization = request.header("authorization");
  const token = authorization?.match(/^Bearer\s+([^\s]+)$/i)?.[1];
  if (!token) {
    sendUnauthorized(response);
    return;
  }

  try {
    const payload = jwt.verify(token, secret);
    if (
      typeof payload === "string" ||
      !payload.sub ||
      ((payload as JwtPayload).role !== "USER" &&
        (payload as JwtPayload).role !== "ADMIN")
    ) {
      sendUnauthorized(response);
      return;
    }

    request.auth = {
      userId: payload.sub,
      role: (payload as JwtPayload).role as AuthenticatedUser["role"],
    };
    next();
  } catch {
    sendUnauthorized(response);
  }
};

export const requireAdmin: RequestHandler = (request, response, next) => {
  if (!request.auth) {
    sendUnauthorized(response);
    return;
  }

  if (request.auth.role !== "ADMIN") {
    response.status(403).json({
      error: {
        code: "FORBIDDEN",
        message: "Administrator access required",
        details: null,
      },
    });
    return;
  }

  next();
};
