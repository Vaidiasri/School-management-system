import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq } from "drizzle-orm";
import {
  franchises,
  hqAnalyticsSnapshots,
  masterTemplates,
  schools,
} from "@sms/db-control";
import {
  academicYears,
  admissionInquiries,
  classSections,
  feeInvoices,
  libraryBooks,
  noDuesClearances,
  numberSequences,
  schoolEvents,
  staffProfiles,
  students,
  transportRoutes,
  users,
} from "@sms/db-school";
import { hashPassword } from "./password.js";

const { Pool } = pg;

const FRANCHISE_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const ALPHA_SCHOOL_ID = "11111111-1111-4111-8111-111111111101";
const BETA_SCHOOL_ID = "22222222-2222-4222-8222-222222222202";

const DEMO_PASSWORD = "Password@123";

async function seedControlPlane() {
  const controlUrl =
    process.env.CONTROL_DATABASE_URL ??
    "postgresql://sms_control:sms_control_dev@localhost:5432/sms_control";
  const pool = new Pool({ connectionString: controlUrl, max: 2 });
  const db = drizzle(pool);

  try {
    console.log("[seed] Seeding Control Plane DB...");
    await db
      .insert(franchises)
      .values({
        id: FRANCHISE_ID,
        code: "APEX_EDU",
        name: "Apex Education Franchise",
        primaryHex: "#1D4ED8",
        accentHex: "#0F766E",
        maxSchools: 50,
      })
      .onConflictDoNothing();

    await db
      .insert(schools)
      .values([
        {
          id: ALPHA_SCHOOL_ID,
          franchiseId: FRANCHISE_ID,
          schoolCode: "ALPHA01",
          name: "Green Valley Public School",
          board: "CBSE",
          city: "Pune",
          state: "Maharashtra",
          status: "ACTIVE",
          primaryHex: "#1D4ED8",
          accentHex: "#0F766E",
          dbTier: "LOGICAL_SHARED",
          dbSecretRef: "env:SCHOOL_ALPHA_DB_URL",
          dbSchemaVersion: 1,
          supportedLocales: ["en", "hi", "mr"],
        },
        {
          id: BETA_SCHOOL_ID,
          franchiseId: FRANCHISE_ID,
          schoolCode: "BETA02",
          name: "Horizon International Academy",
          board: "ICSE",
          city: "Bengaluru",
          state: "Karnataka",
          status: "ACTIVE",
          primaryHex: "#7C3AED",
          accentHex: "#DB2777",
          dbTier: "ENTERPRISE_DEDICATED",
          dbSecretRef: "env:SCHOOL_BETA_DB_URL",
          dbSchemaVersion: 1,
          supportedLocales: ["en", "hi", "mr"],
        },
      ])
      .onConflictDoNothing();

    const existingTemplates = await db.select().from(masterTemplates).limit(1);
    if (existingTemplates.length === 0) {
      await db.insert(masterTemplates).values([
        {
          franchiseId: FRANCHISE_ID,
          type: "TC",
          board: "CBSE",
          name: "CBSE Standard Transfer Certificate v1",
          payload: { fields: ["apaarId", "penNumber", "dobWords", "conduct", "lastClass"] },
        },
        {
          franchiseId: FRANCHISE_ID,
          type: "REPORT_CARD",
          board: "ICSE",
          name: "ICSE Scholastic Report Card v1",
          payload: { scale: "PERCENTAGE_GRADE", includeCoScholastic: true },
        },
      ]);
    }

    const existingSnapshots = await db.select().from(hqAnalyticsSnapshots).limit(1);
    if (existingSnapshots.length === 0) {
      const today = new Date().toISOString().slice(0, 10);
      await db.insert(hqAnalyticsSnapshots).values([
        {
          franchiseId: FRANCHISE_ID,
          schoolId: ALPHA_SCHOOL_ID,
          snapshotDate: today,
          totalStudents: 2145,
          totalStaff: 128,
          attendancePercent: "94.80",
          feeCollected: "3820000.00",
          feeOutstanding: "410000.00",
          openAdmissions: 18,
          tcIssuedCount: 7,
        },
        {
          franchiseId: FRANCHISE_ID,
          schoolId: BETA_SCHOOL_ID,
          snapshotDate: today,
          totalStudents: 1840,
          totalStaff: 112,
          attendancePercent: "96.40",
          feeCollected: "4260000.00",
          feeOutstanding: "285000.00",
          openAdmissions: 12,
          tcIssuedCount: 4,
        },
      ]);
    }
    console.log("[seed] Control Plane DB seeded.");
  } finally {
    await pool.end();
  }
}

async function seedSchoolDb(schoolCode: string, connectionString: string, prefix: string) {
  const pool = new Pool({ connectionString, max: 2 });
  const db = drizzle(pool);

  try {
    console.log(`[seed] Seeding School DB ${schoolCode}...`);
    const passwordHash = hashPassword(DEMO_PASSWORD);
    const domain = `${schoolCode.toLowerCase()}.school.in`;

    const demoUsers = [
      { email: `admin@${domain}`, fullName: "Rajesh Kulkarni", role: "SCHOOL_ADMIN", phone: "9822000001" },
      { email: `principal@${domain}`, fullName: "Dr. Meena Deshpande", role: "PRINCIPAL", phone: "9822000002" },
      { email: `teacher@${domain}`, fullName: "Priya Mehta", role: "TEACHER", phone: "9822000003" },
      { email: `parent@${domain}`, fullName: "Sneha Deshmukh", role: "PARENT", phone: "9822000004" },
      { email: `student@${domain}`, fullName: "Aarav Deshmukh", role: "STUDENT", phone: "9822000005" },
    ];

    for (const u of demoUsers) {
      await db
        .insert(users)
        .values({ ...u, passwordHash, preferredLocale: "en" })
        .onConflictDoNothing();
    }

    const [teacherUser] = await db.select().from(users).where(eq(users.email, `teacher@${domain}`));
    const [parentUser] = await db.select().from(users).where(eq(users.email, `parent@${domain}`));
    const [studentUser] = await db.select().from(users).where(eq(users.email, `student@${domain}`));

    // Academic year
    await db
      .insert(academicYears)
      .values({ code: "2026-27", startsOn: "2026-06-01", endsOn: "2027-04-30", isCurrent: true })
      .onConflictDoNothing();
    const [ay] = await db.select().from(academicYears).where(eq(academicYears.code, "2026-27"));

    // Gapless sequential numbering counters
    for (const scopeType of ["RECEIPT", "TC", "ADMISSION", "BONAFIDE"]) {
      await db
        .insert(numberSequences)
        .values({
          scopeType,
          academicYearCode: "2026-27",
          prefix: `${prefix}-${scopeType.slice(0, 3)}`,
          lastValue: 0,
        })
        .onConflictDoNothing();
    }

    // Class Sections
    const existingSections = await db.select().from(classSections).limit(1);
    let sectionId: string | undefined;
    if (existingSections.length === 0 && ay) {
      const inserted = await db
        .insert(classSections)
        .values([
          { academicYearId: ay.id, grade: "Nursery", section: "B", capacity: 30 },
          { academicYearId: ay.id, grade: "Grade 6", section: "A", capacity: 40 },
          { academicYearId: ay.id, grade: "Grade 9", section: "A", capacity: 40, classTeacherId: teacherUser?.id },
          { academicYearId: ay.id, grade: "Grade 10", section: "B", capacity: 40 },
        ])
        .returning();
      sectionId = inserted[2]?.id ?? inserted[0]?.id;
    } else {
      sectionId = existingSections[0]?.id;
    }

    // Sample Students
    await db
      .insert(students)
      .values([
        {
          admissionNo: `${prefix}-ADM-0001`,
          userId: studentUser?.id,
          parentUserId: parentUser?.id,
          classSectionId: sectionId,
          fullName: "Aarav Deshmukh",
          localName: "आरव देशमुख",
          dateOfBirth: "2012-08-14",
          bloodGroup: "O+",
          houseName: "Blue House",
          apaarId: `APAAR-${prefix}-1001`,
          penNumber: `PEN-${prefix}-1001`,
          status: "ACTIVE",
        },
        {
          admissionNo: `${prefix}-ADM-0002`,
          parentUserId: parentUser?.id,
          classSectionId: sectionId,
          fullName: "Ananya Deshmukh",
          localName: "अनन्या देशमुख",
          dateOfBirth: "2022-03-21",
          bloodGroup: "A+",
          houseName: "Green House",
          status: "ACTIVE",
        },
      ])
      .onConflictDoNothing();

    const [aarav] = await db
      .select()
      .from(students)
      .where(eq(students.admissionNo, `${prefix}-ADM-0001`));

    // Admission Inquiries
    const existingInq = await db.select().from(admissionInquiries).limit(1);
    if (existingInq.length === 0) {
      await db.insert(admissionInquiries).values([
        {
          studentName: "Diya Kulkarni",
          dateOfBirth: "2016-04-10",
          applyingForGrade: "Grade 5",
          academicYear: "2026-27",
          parentName: "Amit Kulkarni",
          parentEmail: "amit.k@example.com",
          parentPhone: "9822112233",
          status: "SHORTLISTED",
        },
        {
          studentName: "Kabir Joshi",
          dateOfBirth: "2019-11-05",
          applyingForGrade: "Grade 2",
          academicYear: "2026-27",
          parentName: "Neha Joshi",
          parentEmail: "neha.j@example.com",
          parentPhone: "9822445566",
          status: "TEST_SCHEDULED",
        },
      ]);
    }

    // Fee Invoice
    const existingInv = await db.select().from(feeInvoices).limit(1);
    if (existingInv.length === 0 && aarav) {
      await db.insert(feeInvoices).values([
        {
          studentId: aarav.id,
          academicYearCode: "2026-27",
          label: "Term 3 Tuition Fee",
          dueDate: "2026-10-15",
          totalAmount: "14500.00",
          paidAmount: "14500.00",
          status: "PAID",
        },
        {
          studentId: aarav.id,
          academicYearCode: "2026-27",
          label: "Q4 Tuition + Transport Fee",
          dueDate: "2027-01-10",
          totalAmount: "14500.00",
          paidAmount: "0.00",
          status: "PENDING",
        },
      ]);
    }

    // Staff Profile
    if (teacherUser) {
      await db
        .insert(staffProfiles)
        .values({
          userId: teacherUser.id,
          employeeCode: `${prefix}-EMP-001`,
          designation: "Senior Mathematics Teacher",
          department: "Academics",
          basicSalary: "52000.00",
          uanNumber: "100123456789",
          joinedOn: "2021-06-15",
        })
        .onConflictDoNothing();
    }

    // Library Book
    await db
      .insert(libraryBooks)
      .values({
        accessionNo: `${prefix}-LIB-001`,
        isbn: "978-0132350884",
        title: "NCERT Mathematics Class 9",
        author: "NCERT",
        rackLocation: "A-12",
        status: "AVAILABLE",
      })
      .onConflictDoNothing();

    // Transport Route
    await db
      .insert(transportRoutes)
      .values({
        routeCode: "R-07",
        routeName: "Kothrud – School Campus",
        vehicleNo: "MH-12-PQ-4040",
        capacity: 42,
        driverName: "Suresh Patil",
        driverPhone: "9822998877",
      })
      .onConflictDoNothing();

    // School Event
    const existingEvents = await db.select().from(schoolEvents).limit(1);
    if (existingEvents.length === 0) {
      await db.insert(schoolEvents).values({
        title: "Annual Sports Day 2027",
        category: "SPORTS",
        eventDate: "2027-01-18",
        houseApplicable: "ALL",
        requiresConsent: true,
      });
    }

    // Sample No-Dues Clearance row
    const existingClear = await db.select().from(noDuesClearances).limit(1);
    if (existingClear.length === 0 && aarav) {
      await db.insert(noDuesClearances).values({
        studentId: aarav.id,
        department: "LIBRARY",
        isCleared: true,
        remarks: "No overdue books",
      });
    }

    console.log(`[seed] School DB ${schoolCode} seeded (demo password: ${DEMO_PASSWORD}).`);
  } finally {
    await pool.end();
  }
}

export async function runSeeds(): Promise<void> {
  await seedControlPlane();
  await seedSchoolDb(
    "ALPHA01",
    process.env.SCHOOL_ALPHA_DB_URL ??
      "postgresql://sms_school_alpha:sms_alpha_dev@localhost:5432/sms_school_alpha",
    "GVPS"
  );
  await seedSchoolDb(
    "BETA02",
    process.env.SCHOOL_BETA_DB_URL ??
      "postgresql://sms_school_beta:sms_beta_dev@localhost:5432/sms_school_beta",
    "HIA"
  );
}
