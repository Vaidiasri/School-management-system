CREATE TYPE "public"."education_board" AS ENUM('CBSE', 'ICSE', 'STATE_BOARD');--> statement-breakpoint
CREATE TYPE "public"."school_status" AS ENUM('PROVISIONING', 'ACTIVE', 'SUSPENDED', 'TRIAL');--> statement-breakpoint
CREATE TYPE "public"."transfer_status" AS ENUM('INITIATED', 'PACKAGE_READY', 'IMPORTED', 'COMPLETED', 'FAILED');--> statement-breakpoint
CREATE TABLE "fleet_migration_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"target_version" integer NOT NULL,
	"status" varchar(24) NOT NULL,
	"duration_ms" integer,
	"error_detail" text,
	"executed_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "franchises" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(32) NOT NULL,
	"name" varchar(160) NOT NULL,
	"primary_hex" varchar(7) DEFAULT '#1D4ED8' NOT NULL,
	"accent_hex" varchar(7) DEFAULT '#0F766E' NOT NULL,
	"logo_url" text,
	"max_schools" integer DEFAULT 25 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "franchises_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "hq_analytics_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"franchise_id" uuid NOT NULL,
	"school_id" uuid NOT NULL,
	"snapshot_date" varchar(10) NOT NULL,
	"total_students" integer DEFAULT 0 NOT NULL,
	"total_staff" integer DEFAULT 0 NOT NULL,
	"attendance_percent" numeric(5, 2) DEFAULT '0',
	"fee_collected" numeric(14, 2) DEFAULT '0',
	"fee_outstanding" numeric(14, 2) DEFAULT '0',
	"open_admissions" integer DEFAULT 0 NOT NULL,
	"tc_issued_count" integer DEFAULT 0 NOT NULL,
	"synced_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inter_branch_transfers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"franchise_id" uuid NOT NULL,
	"origin_school_id" uuid NOT NULL,
	"destination_school_id" uuid NOT NULL,
	"origin_student_id" varchar(64) NOT NULL,
	"destination_student_id" varchar(64),
	"tc_number" varchar(64),
	"package_object_key" text,
	"idempotency_key" varchar(128) NOT NULL,
	"status" "transfer_status" DEFAULT 'INITIATED' NOT NULL,
	"error_message" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "inter_branch_transfers_idempotency_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
CREATE TABLE "master_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"franchise_id" uuid NOT NULL,
	"type" varchar(48) NOT NULL,
	"board" "education_board" NOT NULL,
	"name" varchar(120) NOT NULL,
	"payload" jsonb NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "schools" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"franchise_id" uuid NOT NULL,
	"school_code" varchar(24) NOT NULL,
	"name" varchar(160) NOT NULL,
	"board" "education_board" NOT NULL,
	"city" varchar(80) NOT NULL,
	"state" varchar(80) NOT NULL,
	"status" "school_status" DEFAULT 'PROVISIONING' NOT NULL,
	"primary_hex" varchar(7) DEFAULT '#1D4ED8' NOT NULL,
	"accent_hex" varchar(7) DEFAULT '#0F766E' NOT NULL,
	"logo_url" text,
	"db_tier" varchar(24) DEFAULT 'LOGICAL_SHARED' NOT NULL,
	"db_secret_ref" text NOT NULL,
	"db_schema_version" integer DEFAULT 1 NOT NULL,
	"supported_locales" jsonb DEFAULT '["en","hi","mr"]'::jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "schools_school_code_unique" UNIQUE("school_code")
);
--> statement-breakpoint
ALTER TABLE "fleet_migration_logs" ADD CONSTRAINT "fleet_migration_logs_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hq_analytics_snapshots" ADD CONSTRAINT "hq_analytics_snapshots_franchise_id_franchises_id_fk" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hq_analytics_snapshots" ADD CONSTRAINT "hq_analytics_snapshots_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inter_branch_transfers" ADD CONSTRAINT "inter_branch_transfers_franchise_id_franchises_id_fk" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inter_branch_transfers" ADD CONSTRAINT "inter_branch_transfers_origin_school_id_schools_id_fk" FOREIGN KEY ("origin_school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inter_branch_transfers" ADD CONSTRAINT "inter_branch_transfers_destination_school_id_schools_id_fk" FOREIGN KEY ("destination_school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "master_templates" ADD CONSTRAINT "master_templates_franchise_id_franchises_id_fk" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schools" ADD CONSTRAINT "schools_franchise_id_franchises_id_fk" FOREIGN KEY ("franchise_id") REFERENCES "public"."franchises"("id") ON DELETE no action ON UPDATE no action;