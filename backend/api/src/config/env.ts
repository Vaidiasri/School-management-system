import "dotenv/config";
import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  CORS_ORIGINS: z
    .string()
    .default(
      "http://localhost:3001,http://localhost:3002,http://localhost:3003,http://localhost:3004,http://localhost:3005"
    ),
  JWT_SECRET: z
    .string()
    .min(16)
    .default("dev-only-jwt-secret-change-me-in-production-1234"),
  JWT_EXPIRES_IN: z.string().default("15m"),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().positive().default(7),
  CONTROL_DATABASE_URL: z
    .string()
    .default("postgresql://sms_control:sms_control_dev@localhost:5432/sms_control"),
  SCHOOL_ALPHA_DB_URL: z
    .string()
    .default("postgresql://sms_school_alpha:sms_alpha_dev@localhost:5432/sms_school_alpha"),
  SCHOOL_BETA_DB_URL: z
    .string()
    .default("postgresql://sms_school_beta:sms_beta_dev@localhost:5432/sms_school_beta"),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  TENANT_POOL_MAX_PER_SCHOOL: z.coerce.number().int().positive().default(10),
  TENANT_POOL_LRU_LIMIT: z.coerce.number().int().positive().default(50),
});

export const env = EnvSchema.parse(process.env);
export const allowedOrigins = env.CORS_ORIGINS.split(",").map((s) => s.trim());
