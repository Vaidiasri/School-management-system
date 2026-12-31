import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  boolean,
  integer,
  numeric,
  jsonb,
  uniqueIndex,
  pgEnum,
} from "drizzle-orm/pg-core";

export const attendanceStatusEnum = pgEnum("attendance_status", [
  "PRESENT",
  "ABSENT",
  "LATE",
  "HALF_DAY",
  "EXCUSED",
]);

export const admissionStatusEnum = pgEnum("admission_status", [
  "INQUIRY",
  "APPLIED",
  "TEST_SCHEDULED",
  "SHORTLISTED",
  "WAITLISTED",
  "OFFERED",
  "ENROLLED",
  "REJECTED",
]);

export const studentStatusEnum = pgEnum("student_status", [
  "ACTIVE",
  "SUSPENDED",
  "TRANSFER_PENDING",
  "TRANSFERRED_OUT",
  "ALUMNI",
]);

// --- Auth & RBAC ---
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: varchar("email", { length: 160 }).notNull().unique(),
  phone: varchar("phone", { length: 20 }),
  fullName: varchar("full_name", { length: 160 }).notNull(),
  passwordHash: text("password_hash").notNull(),
  role: varchar("role", { length: 40 }).notNull(),
  preferredLocale: varchar("preferred_locale", { length: 8 }).notNull().default("en"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Rotating Refresh Token Sessions (hashed opaque tokens + reuse detection by familyId)
export const refreshSessions = pgTable("refresh_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  familyId: uuid("family_id").notNull(),
  tokenHash: varchar("token_hash", { length: 128 }).notNull().unique(),
  userAgent: text("user_agent"),
  ipAddress: varchar("ip_address", { length: 64 }),
  expiresAt: timestamp("expires_at").notNull(),
  revokedAt: timestamp("revoked_at"),
  replacedBySessionId: uuid("replaced_by_session_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// --- Academic Core ---
export const academicYears = pgTable("academic_years", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: varchar("code", { length: 16 }).notNull().unique(), // e.g., 2026-27
  startsOn: varchar("starts_on", { length: 10 }).notNull(),
  endsOn: varchar("ends_on", { length: 10 }).notNull(),
  isCurrent: boolean("is_current").notNull().default(false),
});

export const classSections = pgTable("class_sections", {
  id: uuid("id").defaultRandom().primaryKey(),
  academicYearId: uuid("academic_year_id")
    .notNull()
    .references(() => academicYears.id),
  grade: varchar("grade", { length: 32 }).notNull(),
  section: varchar("section", { length: 12 }).notNull(),
  stream: varchar("stream", { length: 32 }),
  capacity: integer("capacity").notNull().default(40),
  classTeacherId: uuid("class_teacher_id").references(() => users.id),
});

// --- Gapless Sequential Numbering (Receipt, TC, Admission Nos) ---
export const numberSequences = pgTable(
  "number_sequences",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    scopeType: varchar("scope_type", { length: 32 }).notNull(), // RECEIPT | TC | ADMISSION | BONAFIDE
    academicYearCode: varchar("academic_year_code", { length: 16 }).notNull(),
    prefix: varchar("prefix", { length: 24 }).notNull(),
    lastValue: integer("last_value").notNull().default(0),
  },
  (t) => [uniqueIndex("seq_scope_year_idx").on(t.scopeType, t.academicYearCode)]
);

// --- Admissions CRM ---
export const admissionInquiries = pgTable("admission_inquiries", {
  id: uuid("id").defaultRandom().primaryKey(),
  studentName: varchar("student_name", { length: 120 }).notNull(),
  dateOfBirth: varchar("date_of_birth", { length: 10 }).notNull(),
  applyingForGrade: varchar("applying_for_grade", { length: 32 }).notNull(),
  academicYear: varchar("academic_year", { length: 16 }).notNull(),
  parentName: varchar("parent_name", { length: 120 }).notNull(),
  parentEmail: varchar("parent_email", { length: 160 }).notNull(),
  parentPhone: varchar("parent_phone", { length: 20 }).notNull(),
  previousSchool: varchar("previous_school", { length: 160 }),
  status: admissionStatusEnum("status").notNull().default("INQUIRY"),
  entranceScore: numeric("entrance_score", { precision: 5, scale: 2 }),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// --- SIS (Student Information System) ---
export const students = pgTable("students", {
  id: uuid("id").defaultRandom().primaryKey(),
  admissionNo: varchar("admission_no", { length: 32 }).notNull().unique(),
  userId: uuid("user_id").references(() => users.id),
  parentUserId: uuid("parent_user_id").references(() => users.id),
  classSectionId: uuid("class_section_id").references(() => classSections.id),
  fullName: varchar("full_name", { length: 160 }).notNull(),
  localName: varchar("local_name", { length: 160 }), // Hindi / Regional script for TC
  dateOfBirth: varchar("date_of_birth", { length: 10 }).notNull(),
  bloodGroup: varchar("blood_group", { length: 8 }),
  houseName: varchar("house_name", { length: 48 }),
  // Optional India IDs (live govt sync out of scope in Phase 1)
  apaarId: varchar("apaar_id", { length: 32 }),
  penNumber: varchar("pen_number", { length: 32 }),
  udiseId: varchar("udise_id", { length: 32 }),
  status: studentStatusEnum("status").notNull().default("ACTIVE"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// --- Attendance ---
export const attendanceRecords = pgTable(
  "attendance_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id),
    classSectionId: uuid("class_section_id")
      .notNull()
      .references(() => classSections.id),
    attendanceDate: varchar("attendance_date", { length: 10 }).notNull(),
    status: attendanceStatusEnum("status").notNull(),
    remarks: varchar("remarks", { length: 200 }),
    markedBy: uuid("marked_by").references(() => users.id),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("att_student_date_idx").on(t.studentId, t.attendanceDate),
  ]
);

// --- Exams & Grading ---
export const exams = pgTable("exams", {
  id: uuid("id").defaultRandom().primaryKey(),
  academicYearId: uuid("academic_year_id")
    .notNull()
    .references(() => academicYears.id),
  name: varchar("name", { length: 120 }).notNull(),
  gradingScheme: varchar("grading_scheme", { length: 32 }).notNull(), // CBSE | ICSE | STATE
  isPublished: boolean("is_published").notNull().default(false),
  publishedAt: timestamp("published_at"),
});

export const examMarks = pgTable(
  "exam_marks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    examId: uuid("exam_id")
      .notNull()
      .references(() => exams.id),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id),
    subjectCode: varchar("subject_code", { length: 32 }).notNull(),
    marksObtained: numeric("marks_obtained", { precision: 6, scale: 2 }),
    maxMarks: numeric("max_marks", { precision: 6, scale: 2 }).notNull(),
    grade: varchar("grade", { length: 8 }),
    remarks: varchar("remarks", { length: 200 }),
  },
  (t) => [uniqueIndex("exam_student_subj_idx").on(t.examId, t.studentId, t.subjectCode)]
);

// --- Fees & Finance ---
export const feeInvoices = pgTable("fee_invoices", {
  id: uuid("id").defaultRandom().primaryKey(),
  studentId: uuid("student_id")
    .notNull()
    .references(() => students.id),
  academicYearCode: varchar("academic_year_code", { length: 16 }).notNull(),
  label: varchar("label", { length: 120 }).notNull(),
  dueDate: varchar("due_date", { length: 10 }).notNull(),
  totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull(),
  concessionAmount: numeric("concession_amount", { precision: 12, scale: 2 }).default("0"),
  paidAmount: numeric("paid_amount", { precision: 12, scale: 2 }).default("0"),
  status: varchar("status", { length: 24 }).notNull().default("PENDING"),
});

export const feePayments = pgTable("fee_payments", {
  id: uuid("id").defaultRandom().primaryKey(),
  invoiceId: uuid("invoice_id")
    .notNull()
    .references(() => feeInvoices.id),
  receiptNo: varchar("receipt_no", { length: 48 }).notNull().unique(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  mode: varchar("mode", { length: 24 }).notNull(), // ONLINE_PG | CASH | CHEQUE | NEFT
  pgProvider: varchar("pg_provider", { length: 24 }),
  pgEventId: varchar("pg_event_id", { length: 128 }).unique(), // Idempotency guard
  status: varchar("status", { length: 24 }).notNull().default("CAPTURED"),
  paidAt: timestamp("paid_at").defaultNow().notNull(),
});

// --- HR & Payroll ---
export const staffProfiles = pgTable("staff_profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  employeeCode: varchar("employee_code", { length: 32 }).notNull().unique(),
  designation: varchar("designation", { length: 80 }).notNull(),
  department: varchar("department", { length: 80 }).notNull(),
  basicSalary: numeric("basic_salary", { precision: 12, scale: 2 }).notNull(),
  uanNumber: varchar("uan_number", { length: 32 }),
  esicNumber: varchar("esic_number", { length: 32 }),
  joinedOn: varchar("joined_on", { length: 10 }).notNull(),
});

// --- Library ---
export const libraryBooks = pgTable("library_books", {
  id: uuid("id").defaultRandom().primaryKey(),
  accessionNo: varchar("accession_no", { length: 48 }).notNull().unique(),
  isbn: varchar("isbn", { length: 24 }),
  title: varchar("title", { length: 200 }).notNull(),
  author: varchar("author", { length: 160 }).notNull(),
  rackLocation: varchar("rack_location", { length: 48 }),
  status: varchar("status", { length: 24 }).notNull().default("AVAILABLE"),
});

export const libraryLoans = pgTable("library_loans", {
  id: uuid("id").defaultRandom().primaryKey(),
  bookId: uuid("book_id")
    .notNull()
    .references(() => libraryBooks.id),
  studentId: uuid("student_id").references(() => students.id),
  issuedOn: varchar("issued_on", { length: 10 }).notNull(),
  dueOn: varchar("due_on", { length: 10 }).notNull(),
  returnedOn: varchar("returned_on", { length: 10 }),
  fineAmount: numeric("fine_amount", { precision: 10, scale: 2 }).default("0"),
});

// --- Transport (Basic Software-Only in Phase 1) ---
export const transportRoutes = pgTable("transport_routes", {
  id: uuid("id").defaultRandom().primaryKey(),
  routeCode: varchar("route_code", { length: 24 }).notNull().unique(),
  routeName: varchar("route_name", { length: 120 }).notNull(),
  vehicleNo: varchar("vehicle_no", { length: 32 }).notNull(),
  capacity: integer("capacity").notNull(),
  driverName: varchar("driver_name", { length: 120 }).notNull(),
  driverPhone: varchar("driver_phone", { length: 20 }).notNull(),
});

// --- Events & Activities ---
export const schoolEvents = pgTable("school_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: varchar("title", { length: 160 }).notNull(),
  category: varchar("category", { length: 48 }).notNull(), // SPORTS | CLUB | CULTURAL | TRIP
  eventDate: varchar("event_date", { length: 10 }).notNull(),
  houseApplicable: varchar("house_applicable", { length: 48 }),
  requiresConsent: boolean("requires_consent").notNull().default(false),
});

// --- Exit Lifecycle: No-Dues Clearance & TC ---
export const noDuesClearances = pgTable("no_dues_clearances", {
  id: uuid("id").defaultRandom().primaryKey(),
  studentId: uuid("student_id")
    .notNull()
    .references(() => students.id),
  department: varchar("department", { length: 48 }).notNull(), // FEES | LIBRARY | TRANSPORT | LAB | PRINCIPAL
  isCleared: boolean("is_cleared").notNull().default(false),
  remarks: varchar("remarks", { length: 250 }),
  clearedBy: uuid("cleared_by").references(() => users.id),
  clearedAt: timestamp("cleared_at"),
});

export const transferCertificates = pgTable("transfer_certificates", {
  id: uuid("id").defaultRandom().primaryKey(),
  studentId: uuid("student_id")
    .notNull()
    .references(() => students.id),
  tcSerialNo: varchar("tc_serial_no", { length: 48 }).notNull().unique(),
  reason: text("reason").notNull(),
  lastWorkingDate: varchar("last_working_date", { length: 10 }).notNull(),
  isInterBranchTransfer: boolean("is_inter_branch_transfer").notNull().default(false),
  pdfObjectKey: text("pdf_object_key"),
  issuedBy: uuid("issued_by").references(() => users.id),
  issuedAt: timestamp("issued_at").defaultNow().notNull(),
});

// --- Append-Only Immutable Audit Log ---
export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorUserId: uuid("actor_user_id"),
  actorRole: varchar("actor_role", { length: 40 }).notNull(),
  action: varchar("action", { length: 80 }).notNull(),
  entityType: varchar("entity_type", { length: 64 }).notNull(),
  entityId: varchar("entity_id", { length: 64 }).notNull(),
  beforeState: jsonb("before_state"),
  afterState: jsonb("after_state"),
  ipAddress: varchar("ip_address", { length: 64 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
