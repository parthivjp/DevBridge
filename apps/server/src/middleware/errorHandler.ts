import type { ErrorRequestHandler } from "express";

export const errorHandler: ErrorRequestHandler = (error: unknown, request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  const databaseErrorCode = typeof error === "object" && error !== null && "code" in error &&
    typeof error.code === "string"
    ? error.code
    : undefined;
  if (databaseErrorCode === "42P10") {
    console.error(JSON.stringify({ event: "snapshot_schema_not_ready", requestId: request.requestId }));
    response.status(503).json({
      error: {
        code: "SNAPSHOT_SCHEMA_NOT_READY",
        message: "Code snapshot storage is not configured. Apply supabase/migrations/202612160002_latest_code_snapshot.sql in Supabase, then try again.",
        requestId: request.requestId
      }
    });
    return;
  }

  const status = typeof error === "object" && error !== null && "status" in error &&
    typeof error.status === "number" && error.status >= 400 && error.status < 500
    ? error.status
    : 500;
  const name = error instanceof Error ? error.name : "UnknownError";
  console.error(JSON.stringify({ event: "request_failed", requestId: request.requestId, name, status, databaseErrorCode }));
  response.status(status).json({
    error: {
      code: status === 400 ? "INVALID_REQUEST" : "INTERNAL_ERROR",
      message: status === 400 ? "Invalid request" : "An unexpected error occurred",
      requestId: request.requestId
    }
  });
};
