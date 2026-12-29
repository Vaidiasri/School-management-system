import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  jsonb,
  integer,
  pgEnum,
  numeric,
} from "drizzle-orm/pg-core";

export const schoolStatusEnum = pgEnum("school_status", [
  "PROVISIONING",
  "ACTIVE",
  "SUSPENDED",
  "TRIAL",
]);

export const educationBoardEnum = pgEnum("education_board", [
  "CBSE",
  "ICSE",
  "STATE_BOARD",
]);

export const transferStatusEnum = pgEnum("transfer_status", [
  "INITIATED",
  "PACKAGE_READY",
  "IMPORTED",
  "COMPLETED",
  "FAILED",
]);

export const franchises = pgTable("franchises", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  primaryHex: varchar("primary_hex", { length: 7 }).notNull().default("#1D4ED8"),
  accentHex: varchar("accent_hex", { length: 7 }).notNull().default("#0F766E"),
  logoUrl: text("logo_url"),
  maxSchools: integer("max_schools").notNull().default(25),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const schools = pgTable("schools", {
  id: uuid("id").defaultRandom().primaryKey(),
  franchiseId: uuid("franchise_id")
    .notNull()
    .references(() => franchises.id),
  schoolCode: varchar("school_code", { length: 24 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  board: educationBoardEnum("board").notNull(),
  city: varchar("city", { length: 80 }).notNull(),
  state: varchar("state", { length: 80 }).notNull(),
  status: schoolStatusEnum("status").notNull().default("PROVISIONING"),
  primaryHex: varchar("primary_hex", { length: 7 }).notNull().default("#1D4ED8"),
  accentHex: varchar("accent_hex", { length: 7 }).notNull().default("#0F766E"),
  logoUrl: text("logo_url"),
  // Routing metadata pointing to the dedicated isolated PostgreSQL DB
  dbTier: varchar("db_tier", { length: 24 }).notNull().default("LOGICAL_SHARED"),
  dbSecretRef: text("db_secret_ref").notNull(),
  dbSchemaVersion: integer("db_schema_version").notNull().default(1),
  supportedLocales: jsonb("supported_locales").$type<string[]>().default(["en", "hi", "mr"]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const masterTemplates = pgTable("master_templates", {
  id: uuid("id").defaultRandom().primaryKey(),
  franchiseId: uuid("franchise_id")
    .notNull()
    .references(() => franchises.id),
  type: varchar("type", { length: 48 }).notNull(), // REPORT_CARD | TC | CURRICULUM | GRADING
  board: educationBoardEnum("board").notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  payload: jsonb("payload").notNull(),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Saga / Outbox coordinator for Cross-DB Inter-Branch Transfers
export const interBranchTransfers = pgTable("inter_branch_transfers", {
  id: uuid("id").defaultRandom().primaryKey(),
  franchiseId: uuid("franchise_id")
    .notNull()
    .references(() => franchises.id),
  originSchoolId: uuid("origin_school_id")
    .notNull()
    .references(() => schools.id),
  destinationSchoolId: uuid("destination_school_id")
    .notNull()
    .references(() => schools.id),
  originStudentId: varchar("origin_student_id", { length: 64 }).notNull(),
  destinationStudentId: varchar("destination_student_id", { length: 64 }),
  tcNumber: varchar("tc_number", { length: 64 }),
  packageObjectKey: text("package_object_key"),
  idempotencyKey: varchar("idempotency_key", { length: 128 }).notNull().unique(),
  status: transferStatusEnum("status").notNull().default("INITIATED"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const hqAnalyticsSnapshots = pgTable("hq_analytics_snapshots", {
  id: uuid("id").defaultRandom().primaryKey(),
  franchiseId: uuid("franchise_id")
    .notNull()
    .references(() => franchises.id),
  schoolId: uuid("school_id")
    .notNull()
    .references(() => schools.id),
  snapshotDate: varchar("snapshot_date", { length: 10 }).notNull(),
  totalStudents: integer("total_students").notNull().default(0),
  totalStaff: integer("total_staff").notNull().default(0),
  attendancePercent: numeric("attendance_percent", { precision: 5, scale: 2 }).default("0"),
  feeCollected: numeric("fee_collected", { precision: 14, scale: 2 }).default("0"),
  feeOutstanding: numeric("fee_outstanding", { precision: 14, scale: 2 }).default("0"),
  openAdmissions: integer("open_admissions").notNull().default(0),
  tcIssuedCount: integer("tc_issued_count").notNull().default(0),
  syncedAt: timestamp("synced_at").defaultNow().notNull(),
});

export const fleetMigrationLogs = pgTable("fleet_migration_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  schoolId: uuid("school_id")
    .notNull()
    .references(() => schools.id),
  targetVersion: integer("target_version").notNull(),
  status: varchar("status", { length: 24 }).notNull(),
  durationMs: integer("duration_ms"),
  errorDetail: text("error_detail"),
  executedAt: timestamp("executed_at").defaultNow().notNull(),
});
