import { Router, type Router as ExpressRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { numberSequences } from "@sms/db-school";
import { AdmissionInquirySchema, MarkAttendanceBatchSchema, TcRequestSchema } from "@sms/contracts";
import { ok, AppError } from "../lib/errors.js";
import { validateBody } from "../lib/validate.js";
import { requireAuth, requireRoles, signAccessToken } from "../lib/auth.js";
import {
  DEMO_SCHOOLS,
  bindTenantContext,
  resolveSchoolTheme,
} from "../lib/tenant-resolver.js";
import { getCurrentTenant } from "../lib/tenant.js";

export const apiRouter: ExpressRouter = Router();

// In-memory demo inquiry log for immediate preview before DB migration
const demoInquiries: Array<Record<string, unknown>> = [
  {
    id: "INQ-2026-101",
    schoolCode: "ALPHA01",
    studentName: "Aarav Deshmukh",
    applyingForGrade: "Grade 6",
    parentName: "Sneha Deshmukh",
    parentPhone: "9822011223",
    status: "SHORTLISTED",
    createdAt: "2026-12-28T09:15:00.000Z",
  },
  {
    id: "INQ-2026-102",
    schoolCode: "ALPHA01",
    studentName: "Ananya Joshi",
    applyingForGrade: "Nursery",
    parentName: "Rohan Joshi",
    parentPhone: "9822044556",
    status: "TEST_SCHEDULED",
    createdAt: "2026-12-29T11:30:00.000Z",
  },
];

// --- 1. Public Brand & Portal Preview Endpoints ---
apiRouter.get("/public/schools/:schoolCode/theme", async (req, res, next) => {
  try {
    const theme = await resolveSchoolTheme(String(req.params.schoolCode));
    if (!theme) {
      return next(new AppError(404, "SCHOOL_NOT_FOUND", "School code not found"));
    }
    return ok(res, theme, 200, theme.schoolCode);
  } catch (err) {
    return next(err);
  }
});

apiRouter.post(
  "/public/schools/:schoolCode/admissions/inquiries",
  validateBody(AdmissionInquirySchema),
  async (req, res, next) => {
    try {
      const schoolCode = String(req.params.schoolCode).toUpperCase();
      const theme = await resolveSchoolTheme(schoolCode);
      if (!theme) {
        return next(new AppError(404, "SCHOOL_NOT_FOUND", "School code not found"));
      }
      const inquiryId = `INQ-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      demoInquiries.unshift({
        id: inquiryId,
        schoolCode,
        ...req.body,
        status: "INQUIRY",
        createdAt: new Date().toISOString(),
      });
      return ok(res, { inquiryId, status: "INQUIRY", schoolCode }, 201, schoolCode);
    } catch (err) {
      return next(err);
    }
  }
);

apiRouter.get("/public/schools/:schoolCode/preview/:portal", (req, res) => {
  const schoolCode = String(req.params.schoolCode).toUpperCase();
  const portal = String(req.params.portal);
  const school = DEMO_SCHOOLS[schoolCode] ?? DEMO_SCHOOLS.ALPHA01;

  const base = {
    schoolCode: school.schoolCode,
    schoolName: school.schoolName,
    dbName: school.dbName,
    dbTier: school.dbTier,
    inquiries: demoInquiries.filter((i) => i.schoolCode === school.schoolCode),
  };

  if (portal === "admin") {
    return ok(
      res,
      {
        ...base,
        kpis: {
          activeStudents: schoolCode === "BETA02" ? 1840 : 2145,
          attendanceToday: schoolCode === "BETA02" ? "96.4%" : "94.8%",
          feeCollectedMonth: schoolCode === "BETA02" ? "₹ 42.6L" : "₹ 38.2L",
          pendingTcClearances: schoolCode === "BETA02" ? 4 : 7,
        },
        schoolsInFranchise: Object.values(DEMO_SCHOOLS).map((s) => ({
          schoolCode: s.schoolCode,
          name: s.schoolName,
          board: s.board,
          city: s.city,
          dbTier: s.dbTier,
          status: s.status,
        })),
      },
      200,
      school.schoolCode
    );
  }

  return ok(res, base, 200, school.schoolCode);
});

// --- 2. Demo Auth Token Issuer (Replace with DB user verification in prod) ---
apiRouter.post("/auth/demo-token", async (req, res, next) => {
  try {
    const schoolCode = String(req.body?.schoolCode ?? "ALPHA01").toUpperCase();
    const role = req.body?.role ?? "SCHOOL_ADMIN";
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

// --- 3. Protected Tenant-Scoped Endpoints (Isolated DB-per-School) ---
apiRouter.get(
  "/attendance/status",
  requireAuth,
  bindTenantContext,
  (req, res) => {
    const tenant = getCurrentTenant();
    return ok(
      res,
      { schoolCode: tenant.schoolCode, message: "Tenant DB context active" },
      200,
      tenant.schoolCode
    );
  }
);

apiRouter.post(
  "/attendance/batch",
  requireAuth,
  requireRoles("TEACHER", "SCHOOL_ADMIN", "PRINCIPAL"),
  bindTenantContext,
  validateBody(MarkAttendanceBatchSchema),
  (req, res) => {
    const tenant = getCurrentTenant();
    return ok(
      res,
      {
        accepted: req.body.records.length,
        date: req.body.date,
        schoolCode: tenant.schoolCode,
      },
      201,
      tenant.schoolCode
    );
  }
);

// Example gapless sequential number allocator inside a Postgres ACID transaction
export async function nextSequentialNumber(
  scopeType: "RECEIPT" | "TC" | "ADMISSION" | "BONAFIDE",
  academicYearCode: string
): Promise<string> {
  const { db } = getCurrentTenant();
  return db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(numberSequences)
      .where(
        sql`${numberSequences.scopeType} = ${scopeType} AND ${numberSequences.academicYearCode} = ${academicYearCode}`
      )
      .for("update");

    if (!rows[0]) {
      throw new AppError(500, "SEQUENCE_MISSING", `Sequence not seeded for ${scopeType}`);
    }
    const nextVal = rows[0].lastValue + 1;
    await tx
      .update(numberSequences)
      .set({ lastValue: nextVal })
      .where(eq(numberSequences.id, rows[0].id));

    return `${rows[0].prefix}/${academicYearCode}/${String(nextVal).padStart(5, "0")}`;
  });
}

apiRouter.post(
  "/exit/tc-requests",
  requireAuth,
  requireRoles("PARENT", "SCHOOL_ADMIN", "PRINCIPAL"),
  bindTenantContext,
  validateBody(TcRequestSchema),
  (req, res) => {
    const tenant = getCurrentTenant();
    return ok(
      res,
      {
        requestId: `TC-REQ-${Date.now()}`,
        schoolCode: tenant.schoolCode,
        departmentsPending: ["FEES", "LIBRARY", "TRANSPORT", "LAB", "PRINCIPAL"],
        isInterBranchTransfer: req.body.isInterBranchTransfer,
      },
      201,
      tenant.schoolCode
    );
  }
);

// --- 4. Franchise Control Plane Summary ---
apiRouter.get(
  "/control-plane/schools",
  requireAuth,
  requireRoles("PLATFORM_SUPER_ADMIN", "FRANCHISE_HQ_ADMIN"),
  (_req, res) => {
    return ok(res, Object.values(DEMO_SCHOOLS).map(({ dbUrl: _hidden, ...rest }) => rest));
  }
);
