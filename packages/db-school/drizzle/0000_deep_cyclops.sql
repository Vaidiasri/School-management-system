CREATE TYPE "public"."admission_status" AS ENUM('INQUIRY', 'APPLIED', 'TEST_SCHEDULED', 'SHORTLISTED', 'WAITLISTED', 'OFFERED', 'ENROLLED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."attendance_status" AS ENUM('PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'EXCUSED');--> statement-breakpoint
CREATE TYPE "public"."student_status" AS ENUM('ACTIVE', 'SUSPENDED', 'TRANSFER_PENDING', 'TRANSFERRED_OUT', 'ALUMNI');--> statement-breakpoint
CREATE TABLE "academic_years" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(16) NOT NULL,
	"starts_on" varchar(10) NOT NULL,
	"ends_on" varchar(10) NOT NULL,
	"is_current" boolean DEFAULT false NOT NULL,
	CONSTRAINT "academic_years_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "admission_inquiries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_name" varchar(120) NOT NULL,
	"date_of_birth" varchar(10) NOT NULL,
	"applying_for_grade" varchar(32) NOT NULL,
	"academic_year" varchar(16) NOT NULL,
	"parent_name" varchar(120) NOT NULL,
	"parent_email" varchar(160) NOT NULL,
	"parent_phone" varchar(20) NOT NULL,
	"previous_school" varchar(160),
	"status" "admission_status" DEFAULT 'INQUIRY' NOT NULL,
	"entrance_score" numeric(5, 2),
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attendance_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"class_section_id" uuid NOT NULL,
	"attendance_date" varchar(10) NOT NULL,
	"status" "attendance_status" NOT NULL,
	"remarks" varchar(200),
	"marked_by" uuid,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_user_id" uuid,
	"actor_role" varchar(40) NOT NULL,
	"action" varchar(80) NOT NULL,
	"entity_type" varchar(64) NOT NULL,
	"entity_id" varchar(64) NOT NULL,
	"before_state" jsonb,
	"after_state" jsonb,
	"ip_address" varchar(64),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "class_sections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"academic_year_id" uuid NOT NULL,
	"grade" varchar(32) NOT NULL,
	"section" varchar(12) NOT NULL,
	"stream" varchar(32),
	"capacity" integer DEFAULT 40 NOT NULL,
	"class_teacher_id" uuid
);
--> statement-breakpoint
CREATE TABLE "exam_marks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exam_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"subject_code" varchar(32) NOT NULL,
	"marks_obtained" numeric(6, 2),
	"max_marks" numeric(6, 2) NOT NULL,
	"grade" varchar(8),
	"remarks" varchar(200)
);
--> statement-breakpoint
CREATE TABLE "exams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"academic_year_id" uuid NOT NULL,
	"name" varchar(120) NOT NULL,
	"grading_scheme" varchar(32) NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	"published_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "fee_invoices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"academic_year_code" varchar(16) NOT NULL,
	"label" varchar(120) NOT NULL,
	"due_date" varchar(10) NOT NULL,
	"total_amount" numeric(12, 2) NOT NULL,
	"concession_amount" numeric(12, 2) DEFAULT '0',
	"paid_amount" numeric(12, 2) DEFAULT '0',
	"status" varchar(24) DEFAULT 'PENDING' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fee_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invoice_id" uuid NOT NULL,
	"receipt_no" varchar(48) NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"mode" varchar(24) NOT NULL,
	"pg_provider" varchar(24),
	"pg_event_id" varchar(128),
	"status" varchar(24) DEFAULT 'CAPTURED' NOT NULL,
	"paid_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "fee_payments_receipt_no_unique" UNIQUE("receipt_no"),
	CONSTRAINT "fee_payments_pg_event_id_unique" UNIQUE("pg_event_id")
);
--> statement-breakpoint
CREATE TABLE "library_books" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"accession_no" varchar(48) NOT NULL,
	"isbn" varchar(24),
	"title" varchar(200) NOT NULL,
	"author" varchar(160) NOT NULL,
	"rack_location" varchar(48),
	"status" varchar(24) DEFAULT 'AVAILABLE' NOT NULL,
	CONSTRAINT "library_books_accession_no_unique" UNIQUE("accession_no")
);
--> statement-breakpoint
CREATE TABLE "library_loans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"book_id" uuid NOT NULL,
	"student_id" uuid,
	"issued_on" varchar(10) NOT NULL,
	"due_on" varchar(10) NOT NULL,
	"returned_on" varchar(10),
	"fine_amount" numeric(10, 2) DEFAULT '0'
);
--> statement-breakpoint
CREATE TABLE "no_dues_clearances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"department" varchar(48) NOT NULL,
	"is_cleared" boolean DEFAULT false NOT NULL,
	"remarks" varchar(250),
	"cleared_by" uuid,
	"cleared_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "number_sequences" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"scope_type" varchar(32) NOT NULL,
	"academic_year_code" varchar(16) NOT NULL,
	"prefix" varchar(24) NOT NULL,
	"last_value" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "school_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(160) NOT NULL,
	"category" varchar(48) NOT NULL,
	"event_date" varchar(10) NOT NULL,
	"house_applicable" varchar(48),
	"requires_consent" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "staff_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"employee_code" varchar(32) NOT NULL,
	"designation" varchar(80) NOT NULL,
	"department" varchar(80) NOT NULL,
	"basic_salary" numeric(12, 2) NOT NULL,
	"uan_number" varchar(32),
	"esic_number" varchar(32),
	"joined_on" varchar(10) NOT NULL,
	CONSTRAINT "staff_profiles_employee_code_unique" UNIQUE("employee_code")
);
--> statement-breakpoint
CREATE TABLE "students" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"admission_no" varchar(32) NOT NULL,
	"user_id" uuid,
	"parent_user_id" uuid,
	"class_section_id" uuid,
	"full_name" varchar(160) NOT NULL,
	"local_name" varchar(160),
	"date_of_birth" varchar(10) NOT NULL,
	"blood_group" varchar(8),
	"house_name" varchar(48),
	"apaar_id" varchar(32),
	"pen_number" varchar(32),
	"udise_id" varchar(32),
	"status" "student_status" DEFAULT 'ACTIVE' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "students_admission_no_unique" UNIQUE("admission_no")
);
--> statement-breakpoint
CREATE TABLE "transfer_certificates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"tc_serial_no" varchar(48) NOT NULL,
	"reason" text NOT NULL,
	"last_working_date" varchar(10) NOT NULL,
	"is_inter_branch_transfer" boolean DEFAULT false NOT NULL,
	"pdf_object_key" text,
	"issued_by" uuid,
	"issued_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "transfer_certificates_tc_serial_no_unique" UNIQUE("tc_serial_no")
);
--> statement-breakpoint
CREATE TABLE "transport_routes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"route_code" varchar(24) NOT NULL,
	"route_name" varchar(120) NOT NULL,
	"vehicle_no" varchar(32) NOT NULL,
	"capacity" integer NOT NULL,
	"driver_name" varchar(120) NOT NULL,
	"driver_phone" varchar(20) NOT NULL,
	CONSTRAINT "transport_routes_route_code_unique" UNIQUE("route_code")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(160) NOT NULL,
	"phone" varchar(20),
	"full_name" varchar(160) NOT NULL,
	"password_hash" text NOT NULL,
	"role" varchar(40) NOT NULL,
	"preferred_locale" varchar(8) DEFAULT 'en' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_class_section_id_class_sections_id_fk" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_marked_by_users_id_fk" FOREIGN KEY ("marked_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_sections" ADD CONSTRAINT "class_sections_academic_year_id_academic_years_id_fk" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_sections" ADD CONSTRAINT "class_sections_class_teacher_id_users_id_fk" FOREIGN KEY ("class_teacher_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_marks" ADD CONSTRAINT "exam_marks_exam_id_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."exams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_marks" ADD CONSTRAINT "exam_marks_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exams" ADD CONSTRAINT "exams_academic_year_id_academic_years_id_fk" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fee_invoices" ADD CONSTRAINT "fee_invoices_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fee_payments" ADD CONSTRAINT "fee_payments_invoice_id_fee_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."fee_invoices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_loans" ADD CONSTRAINT "library_loans_book_id_library_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."library_books"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_loans" ADD CONSTRAINT "library_loans_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "no_dues_clearances" ADD CONSTRAINT "no_dues_clearances_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "no_dues_clearances" ADD CONSTRAINT "no_dues_clearances_cleared_by_users_id_fk" FOREIGN KEY ("cleared_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_parent_user_id_users_id_fk" FOREIGN KEY ("parent_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_class_section_id_class_sections_id_fk" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_certificates" ADD CONSTRAINT "transfer_certificates_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_certificates" ADD CONSTRAINT "transfer_certificates_issued_by_users_id_fk" FOREIGN KEY ("issued_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "att_student_date_idx" ON "attendance_records" USING btree ("student_id","attendance_date");--> statement-breakpoint
CREATE UNIQUE INDEX "exam_student_subj_idx" ON "exam_marks" USING btree ("exam_id","student_id","subject_code");--> statement-breakpoint
CREATE UNIQUE INDEX "seq_scope_year_idx" ON "number_sequences" USING btree ("scope_type","academic_year_code");