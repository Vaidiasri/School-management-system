import { eq } from "drizzle-orm";
import type { Request, Response, NextFunction } from "express";
import type { SchoolTheme } from "@sms/contracts";
import { schools, franchises } from "@sms/db-control";
import { env } from "../config/env.js";
import { controlDb, getSchoolDb, tenantStorage } from "./tenant.js";
import { AppError } from "./errors.js";

export interface DemoSchoolRecord extends SchoolTheme {
  id: string;
  franchiseId: string;
  city: string;
  state: string;
  status: "ACTIVE" | "TRIAL";
  dbTier: string;
  dbName: string;
  dbUrl: string;
}

// Seeded local registry matching docker/postgres/init-multi-db.sql
export const DEMO_SCHOOLS: Record<string, DemoSchoolRecord> = {
  ALPHA01: {
    id: "11111111-1111-4111-8111-111111111101",
    franchiseId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
    schoolCode: "ALPHA01",
    schoolName: "Green Valley Public School",
    franchiseName: "Apex Education Franchise",
    board: "CBSE",
    city: "Pune",
    state: "Maharashtra",
    status: "ACTIVE",
    primaryHex: "#1D4ED8",
    accentHex: "#0F766E",
    logoUrl: null,
    supportedLocales: ["en", "hi", "mr"],
    dbTier: "LOGICAL_SHARED",
    dbName: "sms_school_alpha",
    dbUrl: env.SCHOOL_ALPHA_DB_URL,
  },
  BETA02: {
    id: "22222222-2222-4222-8222-222222222202",
    franchiseId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
    schoolCode: "BETA02",
    schoolName: "Horizon International Academy",
    franchiseName: "Apex Education Franchise",
    board: "ICSE",
    city: "Bengaluru",
    state: "Karnataka",
    status: "ACTIVE",
    primaryHex: "#7C3AED",
    accentHex: "#DB2777",
    logoUrl: null,
    supportedLocales: ["en", "hi", "mr"],
    dbTier: "ENTERPRISE_DEDICATED",
    dbName: "sms_school_beta",
    dbUrl: env.SCHOOL_BETA_DB_URL,
  },
};

export async function resolveSchoolTheme(schoolCode: string): Promise<SchoolTheme | null> {
  const code = schoolCode.toUpperCase();
  try {
    const rows = await controlDb
      .select({
        schoolCode: schools.schoolCode,
        schoolName: schools.name,
        franchiseName: franchises.name,
        board: schools.board,
        primaryHex: schools.primaryHex,
        accentHex: schools.accentHex,
        logoUrl: schools.logoUrl,
        supportedLocales: schools.supportedLocales,
      })
      .from(schools)
      .innerJoin(franchises, eq(schools.franchiseId, franchises.id))
      .where(eq(schools.schoolCode, code))
      .limit(1);

    if (rows[0]) {
      return {
        schoolCode: rows[0].schoolCode,
        schoolName: rows[0].schoolName,
        franchiseName: rows[0].franchiseName,
        board: rows[0].board,
        primaryHex: rows[0].primaryHex,
        accentHex: rows[0].accentHex,
        logoUrl: rows[0].logoUrl,
        supportedLocales: (rows[0].supportedLocales as ("en" | "hi" | "mr")[]) ?? [
          "en",
          "hi",
          "mr",
        ],
      };
    }
  } catch {
    // Graceful fallback while local Docker Control Plane DB isn't booted/migrated yet
  }

  const demo = DEMO_SCHOOLS[code];
  if (!demo) return null;
  return {
    schoolCode: demo.schoolCode,
    schoolName: demo.schoolName,
    franchiseName: demo.franchiseName,
    board: demo.board,
    primaryHex: demo.primaryHex,
    accentHex: demo.accentHex,
    logoUrl: demo.logoUrl,
    supportedLocales: demo.supportedLocales,
  };
}

// Express middleware binding the authenticated user's isolated School DB to AsyncLocalStorage
export function bindTenantContext(req: Request, _res: Response, next: NextFunction) {
  const auth = req.auth;
  if (!auth) {
    return next(new AppError(401, "UNAUTHORIZED", "Missing auth context for tenant routing"));
  }
  const demo = DEMO_SCHOOLS[auth.schoolCode];
  if (!demo) {
    return next(new AppError(404, "TENANT_NOT_FOUND", `Unknown school: ${auth.schoolCode}`));
  }
  const db = getSchoolDb(demo.schoolCode, demo.dbUrl);
  return tenantStorage.run(
    {
      schoolId: auth.schoolId,
      schoolCode: auth.schoolCode,
      franchiseId: auth.franchiseId,
      db,
    },
    () => next()
  );
}
