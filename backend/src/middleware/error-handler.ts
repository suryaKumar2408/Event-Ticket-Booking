import type { ErrorRequestHandler } from "express";

type ErrorWithMetadata = Error & {
  code?: string;
  details?: unknown;
  status?: number;
  statusCode?: number;
  type?: string;
};

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _request,
  response,
  _next,
) => {
  if (response.headersSent) {
    _next(error);
    return;
  }

  const parsedError =
    typeof error === "object" && error !== null
      ? (error as ErrorWithMetadata)
      : (new Error("Unknown error") as ErrorWithMetadata);

  if (parsedError.type === "entity.parse.failed") {
    response.status(400).json({
      error: {
        code: "INVALID_JSON",
        message: "Invalid JSON request body",
        details: null,
      },
    });
    return;
  }

  const status = parsedError.statusCode ?? parsedError.status;
  const isClientError = status !== undefined && status >= 400 && status < 500;
  response.status(isClientError ? status : 500).json({
    error: {
      code:
        (isClientError && parsedError.code) ||
        (isClientError ? "REQUEST_ERROR" : "INTERNAL_SERVER_ERROR"),
      message: isClientError ? parsedError.message : "Internal server error",
      details: isClientError ? (parsedError.details ?? null) : null,
    },
  });
};
