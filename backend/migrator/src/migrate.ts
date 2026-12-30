import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { eq, inArray } from "drizzle-orm";
import {
  CONTROL_MIGRATIONS_DIR,
  fleetMigrationLogs,
  schools,
} from "@sms/db-control";
import { SCHOOL_MIGRATIONS_DIR } from "@sms/db-school";
import fs from "node:fs";
import path from "node:path";

const { Pool } = pg;

export function resolveDbUrlFromRef(secretRef: string): string {
  // Local dev convention: "env:SCHOOL_ALPHA_DB_URL" -> process.env.SCHOOL_ALPHA_DB_URL
  if (secretRef.startsWith("env:")) {
    const envKey = secretRef.slice(4);
    const val = process.env[envKey];
    if (!val) {
      throw new Error(`Missing env var "${envKey}" required by dbSecretRef "${secretRef}"`);
    }
    return val;
  }
  return secretRef;
}

function getLatestMigrationVersion(migrationsDir: string): number {
  const journalPath = path.join(migrationsDir, "meta", "_journal.json");
  if (!fs.existsSync(journalPath)) return 0;
  const journal = JSON.parse(fs.readFileSync(journalPath, "utf8")) as {
    entries?: Array<{ idx: number }>;
  };
  return journal.entries?.length ?? 0;
}

export async function migrateControlDb(): Promise<void> {
  const url =
    process.env.CONTROL_DATABASE_URL ??
    "postgresql://sms_control:sms_control_dev@localhost:5432/sms_control";
  console.log(`[migrator] Migrating Control Plane DB from ${CONTROL_MIGRATIONS_DIR}...`);
  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    const db = drizzle(pool);
    await migrate(db, { migrationsFolder: CONTROL_MIGRATIONS_DIR });
    console.log("[migrator] Control Plane DB migration complete.");
  } finally {
    await pool.end();
  }
}

export async function migrateSchoolDbByUrl(
  schoolCode: string,
  connectionString: string
): Promise<number> {
  const started = Date.now();
  const pool = new Pool({
    connectionString,
    max: 1,
    connectionTimeoutMillis: 10_000,
    options: "-c lock_timeout=3000 -c statement_timeout=30000",
  });
  try {
    const db = drizzle(pool);
    await migrate(db, { migrationsFolder: SCHOOL_MIGRATIONS_DIR });
    const durationMs = Date.now() - started;
    console.log(`[migrator] School ${schoolCode} migrated in ${durationMs}ms.`);
    return durationMs;
  } finally {
    await pool.end();
  }
}

export async function migrateFleet(batchSize = 5): Promise<void> {
  const controlUrl =
    process.env.CONTROL_DATABASE_URL ??
    "postgresql://sms_control:sms_control_dev@localhost:5432/sms_control";
  const targetVersion = getLatestMigrationVersion(SCHOOL_MIGRATIONS_DIR);
  const controlPool = new Pool({ connectionString: controlUrl, max: 2 });

  try {
    const controlDb = drizzle(controlPool);
    const activeSchools = await controlDb
      .select()
      .from(schools)
      .where(inArray(schools.status, ["ACTIVE", "TRIAL", "PROVISIONING"]));

    // If Control Plane has no seeded schools yet, run directly against local env URLs
    if (activeSchools.length === 0) {
      console.log("[migrator] No schools registered in Control DB yet; migrating local ALPHA01 & BETA02 env DBs.");
      const alphaUrl =
        process.env.SCHOOL_ALPHA_DB_URL ??
        "postgresql://sms_school_alpha:sms_alpha_dev@localhost:5432/sms_school_alpha";
      const betaUrl =
        process.env.SCHOOL_BETA_DB_URL ??
        "postgresql://sms_school_beta:sms_beta_dev@localhost:5432/sms_school_beta";
      await migrateSchoolDbByUrl("ALPHA01", alphaUrl);
      await migrateSchoolDbByUrl("BETA02", betaUrl);
      return;
    }

    console.log(
      `[migrator] Running fleet migration v${targetVersion} across ${activeSchools.length} school DB(s) (batch=${batchSize})...`
    );

    // Process in controlled batches to avoid overwhelming shared Postgres clusters
    for (let i = 0; i < activeSchools.length; i += batchSize) {
      const batch = activeSchools.slice(i, i + batchSize);
      const results = await Promise.allSettled(
        batch.map(async (school) => {
          const url = resolveDbUrlFromRef(school.dbSecretRef);
          const durationMs = await migrateSchoolDbByUrl(school.schoolCode, url);
          await controlDb.insert(fleetMigrationLogs).values({
            schoolId: school.id,
            targetVersion,
            status: "SUCCESS",
            durationMs,
          });
          await controlDb
            .update(schools)
            .set({ dbSchemaVersion: targetVersion, updatedAt: new Date() })
            .where(eq(schools.id, school.id));
        })
      );

      for (let j = 0; j < results.length; j++) {
        const res = results[j];
        if (res.status === "rejected") {
          const failed = batch[j];
          const errorDetail =
            res.reason instanceof Error ? res.reason.message : String(res.reason);
          await controlDb.insert(fleetMigrationLogs).values({
            schoolId: failed.id,
            targetVersion,
            status: "FAILED",
            errorDetail,
          });
          throw new Error(
            `Fleet migration aborted at school ${failed.schoolCode}: ${errorDetail}`
          );
        }
      }
    }

    console.log("[migrator] All school DBs migrated successfully.");
  } finally {
    await controlPool.end();
  }
}
