import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code = "REQUEST_FAILED"
  ) {
    super(message);
  }
}

export const notFound: RequestHandler = (_request, response) => {
  response.status(404).json({ code: "NOT_FOUND", message: "Endpoint not found" });
};

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ZodError) {
    response.status(400).json({
      code: "VALIDATION_ERROR",
      message: "Invalid request data",
      errors: error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message
      }))
    });
    return;
  }

  if (error instanceof HttpError) {
    response.status(error.status).json({ code: error.code, message: error.message });
    return;
  }

  const databaseError = error as { code?: string };
  if (["ER_NO_SUCH_TABLE", "ER_TABLEACCESS_DENIED_ERROR"].includes(databaseError.code || "")) {
    response.status(503).json({ code: "MIGRATION_REQUIRED", message: "Database table or permissions are not ready" });
    return;
  }
  if (databaseError.code === "ER_DUP_ENTRY") {
    response.status(409).json({ code: "DUPLICATE", message: "Resource already exists" });
    return;
  }
  if (["ER_ROW_IS_REFERENCED_2", "ER_NO_REFERENCED_ROW_2"].includes(databaseError.code || "")) {
    response.status(409).json({ code: "RELATED_DATA", message: "This change conflicts with related data" });
    return;
  }

  console.error(error);
  response.status(500).json({ code: "INTERNAL_ERROR", message: "Internal server error" });
};
