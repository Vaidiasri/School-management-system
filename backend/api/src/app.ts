import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { pinoHttp } from "pino-http";
import { randomUUID } from "node:crypto";
import { allowedOrigins } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { errorHandler, ok } from "./lib/errors.js";
import { authRouter } from "./routes/auth.js";
import { apiRouter } from "./routes/index.js";

export function createApp(): express.Express {
  const app = express();

  app.set("trust proxy", 1);

  // Request correlation ID
  app.use((req, res, next) => {
    const id = String(req.headers["x-request-id"] ?? randomUUID());
    res.setHeader("x-request-id", id);
    next();
  });

  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
    })
  );
  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: "2mb" }));
  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (req) => req.url === "/health/live" },
    })
  );

  // Baseline global rate limit (swap store to rate-limit-redis in prod)
  app.use(
    rateLimit({
      windowMs: 60_000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  // Container health & readiness probes
  app.get("/health/live", (_req, res) => {
    res.status(200).json({ status: "ok", service: "sms-api" });
  });

  app.get("/health/ready", (_req, res) => {
    return ok(res, {
      status: "ready",
      service: "sms-api",
      mode: "db-per-school-express5",
    });
  });

  // Versioned API routes
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1", apiRouter);

  // Express 5 safe 404 catch-all
  app.use((req, res) => {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: `Route not found: ${req.method} ${req.originalUrl}` },
    });
  });

  app.use(errorHandler);
  return app;
}
