import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import type { Request, Response, NextFunction } from "express";
import type { UserRole } from "@sms/contracts";
import { env } from "../config/env.js";
import { AppError } from "./errors.js";

const secretKey = new TextEncoder().encode(env.JWT_SECRET);

export const REFRESH_COOKIE_NAME = "sms_refresh";
export const SCHOOL_CODE_COOKIE_NAME = "sms_school_code";
export const REFRESH_COOKIE_PATH = "/api/v1/auth";

export interface AuthTokenPayload {
  userId: string;
  email: string;
  role: UserRole;
  schoolId: string;
  schoolCode: string;
  franchiseId: string;
  sid?: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthTokenPayload;
    }
  }
}

export function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plain, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(plain: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = scryptSync(plain, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return timingSafeEqual(keyBuf, derivedBuf);
}

// Cryptographically random opaque refresh token (never stored in plain text)
export function generateRefreshToken(): string {
  return randomBytes(48).toString("base64url");
}

// SHA-256 hash stored in refresh_sessions.token_hash
export function hashRefreshToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function setRefreshCookies(
  res: Response,
  schoolCode: string,
  rawRefreshToken: string,
  maxAgeMs: number
): void {
  const secure = env.NODE_ENV === "production";
  const cookieOpts = {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: REFRESH_COOKIE_PATH,
    maxAge: maxAgeMs,
  };
  res.cookie(REFRESH_COOKIE_NAME, rawRefreshToken, cookieOpts);
  res.cookie(SCHOOL_CODE_COOKIE_NAME, schoolCode, cookieOpts);
}

export function clearRefreshCookies(res: Response): void {
  const secure = env.NODE_ENV === "production";
  const clearOpts = {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: REFRESH_COOKIE_PATH,
  };
  res.clearCookie(REFRESH_COOKIE_NAME, clearOpts);
  res.clearCookie(SCHOOL_CODE_COOKIE_NAME, clearOpts);
}

export async function signAccessToken(payload: AuthTokenPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(env.JWT_EXPIRES_IN)
    .sign(secretKey);
}

export async function verifyAccessToken(token: string): Promise<AuthTokenPayload> {
  const { payload } = await jwtVerify(token, secretKey);
  return payload as unknown as AuthTokenPayload;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return next(new AppError(401, "UNAUTHORIZED", "Missing Bearer token"));
  }
  try {
    req.auth = await verifyAccessToken(authHeader.slice(7));
    return next();
  } catch {
    return next(new AppError(401, "INVALID_TOKEN", "Access token invalid or expired"));
  }
}

export function requireRoles(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
    }
    if (!roles.includes(req.auth.role)) {
      return next(new AppError(403, "FORBIDDEN", "Insufficient role permissions"));
    }
    return next();
  };
}
