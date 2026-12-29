import type { Request, Response, NextFunction } from "express";
import type { ApiResponse } from "@sms/contracts";
import { logger } from "./logger.js";

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function ok<T>(res: Response, data: T, status = 200, schoolCode?: string) {
  const payload: ApiResponse<T> = {
    success: true,
    data,
    meta: {
      traceId: String(res.getHeader("x-request-id") ?? ""),
      schoolCode,
      timestamp: new Date().toISOString(),
    },
  };
  return res.status(status).json(payload);
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
      meta: { timestamp: new Date().toISOString() },
    } satisfies ApiResponse<never>);
  }

  logger.error({ err, path: req.originalUrl, method: req.method }, "Unhandled error");
  return res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred.",
    },
    meta: { timestamp: new Date().toISOString() },
  } satisfies ApiResponse<never>);
}
