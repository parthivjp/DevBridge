import type { ErrorRequestHandler } from "express";

export const errorHandler: ErrorRequestHandler = (error: unknown, request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  const status = typeof error === "object" && error !== null && "status" in error &&
    typeof error.status === "number" && error.status >= 400 && error.status < 500
    ? error.status
    : 500;
  const name = error instanceof Error ? error.name : "UnknownError";
  console.error(JSON.stringify({ event: "request_failed", requestId: request.requestId, name, status }));
  response.status(status).json({
    error: {
      code: status === 400 ? "INVALID_REQUEST" : "INTERNAL_ERROR",
      message: status === 400 ? "Invalid request" : "An unexpected error occurred",
      requestId: request.requestId
    }
  });
};
