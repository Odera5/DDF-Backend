import { ZodError } from "zod";

export function asyncHandler(handler) {
  return function wrappedHandler(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

export function notFoundHandler(req, _res, next) {
  next(createHttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: "Validation failed",
      details: err.flatten(),
    });
  }

  if (err.code === "P2002") {
    const target = Array.isArray(err.meta?.target) ? err.meta.target.join(", ") : err.meta?.target;
    return res.status(409).json({
      error: target
        ? `A record with that unique value already exists: ${target}.`
        : "A record with that unique value already exists.",
    });
  }

  if (err.name === "PrismaClientInitializationError") {
    return res.status(503).json({
      error: "Database unavailable",
    });
  }

  if (err.name === "PrismaClientKnownRequestError" && err.code === "P2025") {
    return res.status(404).json({
      error: "Requested record was not found.",
    });
  }

  console.error(err);

  return res.status(err.statusCode ?? 500).json({
    error: err.message ?? "Internal server error",
  });
}

export function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}
