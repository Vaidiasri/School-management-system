import { Router, type Router as ExpressRouter } from "express";
import { count, desc, eq, sql } from "drizzle-orm";
import {
  admissionInquiries,
  attendanceRecords,
  feeInvoices,
  noDuesClearances,
  numberSequences,
  staffProfiles,
  students,
  users,
} from "@sms/db-school";
import { franchises, hqAnalyticsSnapshots, schools } from "@sms/db-control";
import {
  AdmissionInquirySchema,
  LoginRequestSchema,
  MarkAttendanceBatchSchema,
  TcRequestSchema,
  type UserRole,
} from "@sms/contracts";
import { env } from "../config/env.js";
import { ok, AppError } from "../lib/errors.js";
import { validateBody } from "../lib/validate.js";
import {
  requireAuth,
  requireRoles,
  signAccessToken,
  verifyPassword,
} from "../lib/auth.js";
import {
  DEMO_SCHOOLS,
  bindTenantContext,
  resolveSchoolTheme,
} from "../lib/tenant-resolver.js";
import { controlDb, getCurrentTenant, getSchoolDb } from "../lib/tenant.js";

export const apiRouter: ExpressRouter = Router();

// In-memory dev preview store used ONLY when local Postgres isn't started yet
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

// --- 1. Public Brand & Online Admission Inquiry Endpoints ---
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

      const school = DEMO_SCHOOLS[schoolCode];
      if (school) {
        try {
          const db = getSchoolDb(school.schoolCode, school.dbUrl);
          const [created] = await db
            .insert(admissionInquiries)
            .values({
              studentName: req.body.studentName,
              dateOfBirth: req.body.dateOfBirth,
              applyingForGrade: req.body.applyingForGrade,
              academicYear: req.body.academicYear,
              parentName: req.body.parentName,
              parentEmail: req.body.parentEmail,
              parentPhone: req.body.parentPhone,
              previousSchool: req.body.previousSchool,
              notes: req.body.notes,
              status: "INQUIRY",
            })
            .returning({ id: admissionInquiries.id, status: admissionInquiries.status });

          return ok(
            res,
            { inquiryId: created.id, status: created.status, schoolCode, source: "postgres" },
            201,
            schoolCode
          );
        } catch (dbErr) {
          if (env.NODE_ENV === "production") {
            return next(dbErr);
          }
        }
      }

      const inquiryId = `INQ-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      demoInquiries.unshift({
        id: inquiryId,
        schoolCode,
        ...req.body,
        status: "INQUIRY",
        createdAt: new Date().toISOString(),
      });
      return ok(res, { inquiryId, status: "INQUIRY", schoolCode, source: "memory-dev" }, 201, schoolCode);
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

// --- 2. Authentication (Real DB-Backed Login + Dev Demo Token) ---
apiRouter.post("/auth/login", validateBody(LoginRequestSchema), async (req, res, next) => {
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

    const accessToken = await signAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role as UserRole,
      schoolId: school.id,
      schoolCode: school.schoolCode,
      franchiseId: school.franchiseId,
    });

    return ok(
      res,
      {
        accessToken,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          preferredLocale: user.preferredLocale,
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

if (env.NODE_ENV !== "production") {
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
}

// --- 3. Protected Tenant-Scoped CRUD Endpoints (Isolated DB-per-School) ---
apiRouter.get(
  "/dashboard/summary",
  requireAuth,
  bindTenantContext,
  async (_req, res, next) => {
    try {
      const { db, schoolCode } = getCurrentTenant();
      const [[studentCount], [inquiryCount], [staffCount], [pendingInvCount]] =
        await Promise.all([
          db.select({ value: count() }).from(students),
          db.select({ value: count() }).from(admissionInquiries),
          db.select({ value: count() }).from(staffProfiles),
          db
            .select({ value: count() })
            .from(feeInvoices)
            .where(eq(feeInvoices.status, "PENDING")),
        ]);

      return ok(
        res,
        {
          schoolCode,
          students: studentCount?.value ?? 0,
          inquiries: inquiryCount?.value ?? 0,
          staff: staffCount?.value ?? 0,
          pendingFeeInvoices: pendingInvCount?.value ?? 0,
        },
        200,
        schoolCode
      );
    } catch (err) {
      return next(err);
    }
  }
);

apiRouter.get(
  "/admissions/inquiries",
  requireAuth,
  requireRoles("ADMISSION_OFFICER", "SCHOOL_ADMIN", "PRINCIPAL", "FRANCHISE_HQ_ADMIN"),
  bindTenantContext,
  async (_req, res, next) => {
    try {
      const { db, schoolCode } = getCurrentTenant();
      const rows = await db
        .select()
        .from(admissionInquiries)
        .orderBy(desc(admissionInquiries.createdAt))
        .limit(100);
      return ok(res, rows, 200, schoolCode);
    } catch (err) {
      return next(err);
    }
  }
);

apiRouter.get(
  "/students",
  requireAuth,
  requireRoles("SCHOOL_ADMIN", "PRINCIPAL", "TEACHER", "ACADEMIC_COORDINATOR", "ACCOUNTANT"),
  bindTenantContext,
  async (_req, res, next) => {
    try {
      const { db, schoolCode } = getCurrentTenant();
      const rows = await db.select().from(students).limit(200);
      return ok(res, rows, 200, schoolCode);
    } catch (err) {
      return next(err);
    }
  }
);

apiRouter.post(
  "/attendance/batch",
  requireAuth,
  requireRoles("TEACHER", "SCHOOL_ADMIN", "PRINCIPAL"),
  bindTenantContext,
  validateBody(MarkAttendanceBatchSchema),
  async (req, res, next) => {
    try {
      const { db, schoolCode } = getCurrentTenant();
      const markedBy = req.auth?.userId;
      for (const rec of req.body.records) {
        await db
          .insert(attendanceRecords)
          .values({
            studentId: rec.studentId,
            classSectionId: req.body.classSectionId,
            attendanceDate: req.body.date,
            status: rec.status,
            remarks: rec.remarks,
            markedBy,
          })
          .onConflictDoUpdate({
            target: [attendanceRecords.studentId, attendanceRecords.attendanceDate],
            set: {
              status: rec.status,
              remarks: rec.remarks,
              markedBy,
              updatedAt: new Date(),
            },
          });
      }
      return ok(
        res,
        { accepted: req.body.records.length, date: req.body.date, schoolCode },
        201,
        schoolCode
      );
    } catch (err) {
      return next(err);
    }
  }
);

// Gapless sequential number allocator inside a Postgres ACID transaction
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
  async (req, res, next) => {
    try {
      const { db, schoolCode } = getCurrentTenant();
      const departments = ["FEES", "LIBRARY", "TRANSPORT", "LAB", "PRINCIPAL"] as const;

      await db.transaction(async (tx) => {
        for (const department of departments) {
          await tx.insert(noDuesClearances).values({
            studentId: req.body.studentId,
            department,
            isCleared: false,
            remarks: `Auto-created for TC request (${req.body.reason})`,
          });
        }
      });

      return ok(
        res,
        {
          schoolCode,
          studentId: req.body.studentId,
          departmentsPending: departments,
          isInterBranchTransfer: req.body.isInterBranchTransfer,
        },
        201,
        schoolCode
      );
    } catch (err) {
      return next(err);
    }
  }
);

// --- 4. Franchise Control Plane Summary (Real HQ Rolled-Up Analytics) ---
apiRouter.get(
  "/control-plane/schools",
  requireAuth,
  requireRoles("PLATFORM_SUPER_ADMIN", "FRANCHISE_HQ_ADMIN"),
  async (_req, res, next) => {
    try {
      const rows = await controlDb
        .select({
          id: schools.id,
          schoolCode: schools.schoolCode,
          name: schools.name,
          board: schools.board,
          city: schools.city,
          state: schools.state,
          status: schools.status,
          dbTier: schools.dbTier,
          dbSchemaVersion: schools.dbSchemaVersion,
          franchiseName: franchises.name,
        })
        .from(schools)
        .innerJoin(franchises, eq(schools.franchiseId, franchises.id));
      return ok(res, rows);
    } catch (err) {
      return next(err);
    }
  }
);

apiRouter.get(
  "/control-plane/hq-summary",
  requireAuth,
  requireRoles("PLATFORM_SUPER_ADMIN", "FRANCHISE_HQ_ADMIN"),
  async (_req, res, next) => {
    try {
      const snapshots = await controlDb
        .select()
        .from(hqAnalyticsSnapshots)
        .orderBy(desc(hqAnalyticsSnapshots.syncedAt))
        .limit(50);
      return ok(res, snapshots);
    } catch (err) {
      return next(err);
    }
  }
);
