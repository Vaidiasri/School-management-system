import { randomUUID } from "node:crypto";
import { Router, type Router as ExpressRouter } from "express";
import { and, eq, isNull } from "drizzle-orm";
import { refreshSessions, users } from "@sms/db-school";
import {
  LoginRequestSchema,
  type SupportedLocale,
  type UserRole,
} from "@sms/contracts";
import { env } from "../config/env.js";
import { AppError, ok } from "../lib/errors.js";
import { validateBody } from "../lib/validate.js";
import {
  REFRESH_COOKIE_NAME,
  SCHOOL_CODE_COOKIE_NAME,
  clearRefreshCookies,
  generateRefreshToken,
  hashRefreshToken,
  requireAuth,
  setRefreshCookies,
  signAccessToken,
  verifyPassword,
} from "../lib/auth.js";
import { DEMO_SCHOOLS, bindTenantContext } from "../lib/tenant-resolver.js";
import { getCurrentTenant, getSchoolDb } from "../lib/tenant.js";
import { logger } from "../lib/logger.js";

export const authRouter: ExpressRouter = Router();

const REFRESH_TTL_MS = env.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000;

// --- POST /api/v1/auth/login ---
authRouter.post("/login", validateBody(LoginRequestSchema), async (req, res, next) => {
  try {
    const { schoolCode, email, password } = req.body;
    const school = DEMO_SCHOOLS[schoolCode];
    if (!school) {
      return next(new AppError(404, "SCHOOL_NOT_FOUND", "Invalid school code"));
    }

    const db = getSchoolDb(school.schoolCode, school.dbUrl);
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
      return next(new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password"));
    }

    const rawRefreshToken = generateRefreshToken();
    const tokenHash = hashRefreshToken(rawRefreshToken);
    const familyId = randomUUID();
    const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);

    const [session] = await db
      .insert(refreshSessions)
      .values({
        userId: user.id,
        familyId,
        tokenHash,
        userAgent: req.headers["user-agent"] ?? null,
        ipAddress: req.ip ?? null,
        expiresAt,
      })
      .returning({ id: refreshSessions.id });

    const accessToken = await signAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role as UserRole,
      schoolId: school.id,
      schoolCode: school.schoolCode,
      franchiseId: school.franchiseId,
      sid: session.id,
    });

    setRefreshCookies(res, school.schoolCode, rawRefreshToken, REFRESH_TTL_MS);

    return ok(
      res,
      {
        accessToken,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role as UserRole,
          preferredLocale: user.preferredLocale as SupportedLocale,
        },
        schoolCode: school.schoolCode,
      },
      200,
      school.schoolCode
    );
  } catch (err) {
    return next(err);
  }
});

// --- POST /api/v1/auth/refresh (Rotation + Reuse Detection) ---
authRouter.post("/refresh", async (req, res, next) => {
  try {
    const rawRefresh =
      (req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined) ??
      (req.body?.refreshToken as string | undefined);
    const schoolCodeRaw =
      (req.cookies?.[SCHOOL_CODE_COOKIE_NAME] as string | undefined) ??
      (req.body?.schoolCode as string | undefined);

    if (!rawRefresh || !schoolCodeRaw) {
      clearRefreshCookies(res);
      return next(new AppError(401, "REFRESH_MISSING", "Missing refresh token"));
    }

    const schoolCode = schoolCodeRaw.toUpperCase();
    const school = DEMO_SCHOOLS[schoolCode];
    if (!school) {
      clearRefreshCookies(res);
      return next(new AppError(401, "SCHOOL_NOT_FOUND", "Invalid school code"));
    }

    const db = getSchoolDb(school.schoolCode, school.dbUrl);
    const incomingHash = hashRefreshToken(rawRefresh);
    const newRawToken = generateRefreshToken();
    const newTokenHash = hashRefreshToken(newRawToken);
    const newExpiresAt = new Date(Date.now() + REFRESH_TTL_MS);

    const outcome = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(refreshSessions)
        .where(eq(refreshSessions.tokenHash, incomingHash))
        .for("update");

      if (!existing) {
        return { kind: "INVALID" as const };
      }

      // REUSE DETECTION: If this token was already rotated/revoked, kill the entire family!
      if (existing.revokedAt) {
        await tx
          .update(refreshSessions)
          .set({ revokedAt: new Date() })
          .where(
            and(
              eq(refreshSessions.familyId, existing.familyId),
              isNull(refreshSessions.revokedAt)
            )
          );
        return { kind: "REUSE" as const, familyId: existing.familyId, userId: existing.userId };
      }

      if (existing.expiresAt.getTime() < Date.now()) {
        await tx
          .update(refreshSessions)
          .set({ revokedAt: new Date() })
          .where(eq(refreshSessions.id, existing.id));
        return { kind: "EXPIRED" as const };
      }

      const [user] = await tx
        .select()
        .from(users)
        .where(eq(users.id, existing.userId))
        .limit(1);

      if (!user || !user.isActive) {
        await tx
          .update(refreshSessions)
          .set({ revokedAt: new Date() })
          .where(eq(refreshSessions.familyId, existing.familyId));
        return { kind: "USER_INACTIVE" as const };
      }

      const [nextSession] = await tx
        .insert(refreshSessions)
        .values({
          userId: user.id,
          familyId: existing.familyId,
          tokenHash: newTokenHash,
          userAgent: req.headers["user-agent"] ?? existing.userAgent,
          ipAddress: req.ip ?? existing.ipAddress,
          expiresAt: newExpiresAt,
        })
        .returning({ id: refreshSessions.id });

      await tx
        .update(refreshSessions)
        .set({
          revokedAt: new Date(),
          replacedBySessionId: nextSession.id,
        })
        .where(eq(refreshSessions.id, existing.id));

      return { kind: "OK" as const, user, sessionId: nextSession.id };
    });

    if (outcome.kind !== "OK") {
      clearRefreshCookies(res);
      if (outcome.kind === "REUSE") {
        logger.warn(
          { schoolCode, userId: outcome.userId, familyId: outcome.familyId },
          "Refresh token reuse detected; revoked entire session family"
        );
        return next(
          new AppError(
            401,
            "TOKEN_REUSE_DETECTED",
            "Session invalidated for security. Please log in again."
          )
        );
      }
      return next(
        new AppError(401, "REFRESH_INVALID", "Refresh session expired or invalid")
      );
    }

    const accessToken = await signAccessToken({
      userId: outcome.user.id,
      email: outcome.user.email,
      role: outcome.user.role as UserRole,
      schoolId: school.id,
      schoolCode: school.schoolCode,
      franchiseId: school.franchiseId,
      sid: outcome.sessionId,
    });

    setRefreshCookies(res, school.schoolCode, newRawToken, REFRESH_TTL_MS);

    return ok(
      res,
      {
        accessToken,
        schoolCode: school.schoolCode,
        role: outcome.user.role as UserRole,
      },
      200,
      school.schoolCode
    );
  } catch (err) {
    return next(err);
  }
});

// --- GET /api/v1/auth/me ---
authRouter.get("/me", requireAuth, bindTenantContext, async (req, res, next) => {
  try {
    const { db, schoolCode } = getCurrentTenant();
    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        role: users.role,
        preferredLocale: users.preferredLocale,
      })
      .from(users)
      .where(eq(users.id, req.auth!.userId))
      .limit(1);

    if (!user) {
      return next(new AppError(404, "USER_NOT_FOUND", "User no longer exists"));
    }

    return ok(res, { user, schoolCode }, 200, schoolCode);
  } catch (err) {
    return next(err);
  }
});

// --- POST /api/v1/auth/logout ---
authRouter.post("/logout", async (req, res, next) => {
  try {
    const rawRefresh = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    const schoolCodeRaw = req.cookies?.[SCHOOL_CODE_COOKIE_NAME] as string | undefined;

    if (rawRefresh && schoolCodeRaw) {
      const school = DEMO_SCHOOLS[schoolCodeRaw.toUpperCase()];
      if (school) {
        try {
          const db = getSchoolDb(school.schoolCode, school.dbUrl);
          await db
            .update(refreshSessions)
            .set({ revokedAt: new Date() })
            .where(eq(refreshSessions.tokenHash, hashRefreshToken(rawRefresh)));
        } catch {
          // Always clear cookies even if DB is temporarily unreachable
        }
      }
    }

    clearRefreshCookies(res);
    return ok(res, { loggedOut: true });
  } catch (err) {
    return next(err);
  }
});

// --- POST /api/v1/auth/logout-all ---
authRouter.post("/logout-all", requireAuth, bindTenantContext, async (req, res, next) => {
  try {
    const { db, schoolCode } = getCurrentTenant();
    await db
      .update(refreshSessions)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(refreshSessions.userId, req.auth!.userId),
          isNull(refreshSessions.revokedAt)
        )
      );
    clearRefreshCookies(res);
    return ok(res, { loggedOutAll: true }, 200, schoolCode);
  } catch (err) {
    return next(err);
  }
});

// --- Non-production demo token helper ---
if (env.NODE_ENV !== "production") {
  authRouter.post("/demo-token", async (req, res, next) => {
    try {
      const schoolCode = String(req.body?.schoolCode ?? "ALPHA01").toUpperCase();
      const role = (req.body?.role ?? "SCHOOL_ADMIN") as UserRole;
      const school = DEMO_SCHOOLS[schoolCode];
      if (!school) {
        return next(new AppError(404, "SCHOOL_NOT_FOUND", "Unknown school code"));
      }
      const token = await signAccessToken({
        userId: "00000000-0000-4000-8000-000000000001",
        email: `demo@${schoolCode.toLowerCase()}.school.in`,
        role,
        schoolId: school.id,
        schoolCode: school.schoolCode,
        franchiseId: school.franchiseId,
      });
      return ok(res, { accessToken: token, schoolCode: school.schoolCode, role }, 200, schoolCode);
    } catch (err) {
      return next(err);
    }
  });
}
