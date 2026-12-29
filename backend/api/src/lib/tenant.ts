import { AsyncLocalStorage } from "node:async_hooks";
import pg from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schoolSchema from "@sms/db-school";
import * as controlSchema from "@sms/db-control";
import { env } from "../config/env.js";
import { logger } from "./logger.js";

const { Pool } = pg;

// Central Control Plane DB Pool (Single Pool)
const controlPool = new Pool({
  connectionString: env.CONTROL_DATABASE_URL,
  max: 15,
  idleTimeoutMillis: 30_000,
});
export const controlDb = drizzle(controlPool, { schema: controlSchema });

// Bounded LRU Pool Manager for Isolated DB-per-School Connections
type SchoolDb = NodePgDatabase<typeof schoolSchema>;
interface PoolEntry {
  pool: pg.Pool;
  db: SchoolDb;
  lastUsedAt: number;
}

const tenantPools = new Map<string, PoolEntry>();

export interface TenantContext {
  schoolId: string;
  schoolCode: string;
  franchiseId: string;
  db: SchoolDb;
}

export const tenantStorage = new AsyncLocalStorage<TenantContext>();

export function getSchoolDb(schoolCode: string, connectionString: string): SchoolDb {
  const existing = tenantPools.get(schoolCode);
  if (existing) {
    existing.lastUsedAt = Date.now();
    return existing.db;
  }

  // Evict least-recently-used pool if over configured cap
  if (tenantPools.size >= env.TENANT_POOL_LRU_LIMIT) {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;
    for (const [key, entry] of tenantPools.entries()) {
      if (entry.lastUsedAt < oldestTime) {
        oldestTime = entry.lastUsedAt;
        oldestKey = key;
      }
    }
    if (oldestKey) {
      const evicted = tenantPools.get(oldestKey);
      tenantPools.delete(oldestKey);
      void evicted?.pool.end().catch((err) => {
        logger.warn({ err, schoolCode: oldestKey }, "Error closing evicted pool");
      });
    }
  }

  const pool = new Pool({
    connectionString,
    max: env.TENANT_POOL_MAX_PER_SCHOOL,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });

  const db = drizzle(pool, { schema: schoolSchema });
  tenantPools.set(schoolCode, { pool, db, lastUsedAt: Date.now() });
  logger.info({ schoolCode, poolCount: tenantPools.size }, "Opened tenant DB pool");
  return db;
}

export function getCurrentTenant(): TenantContext {
  const ctx = tenantStorage.getStore();
  if (!ctx) {
    throw new Error("No active tenant context bound to AsyncLocalStorage.");
  }
  return ctx;
}

export async function closeAllPools(): Promise<void> {
  await controlPool.end();
  const closers = Array.from(tenantPools.values()).map((entry) => entry.pool.end());
  tenantPools.clear();
  await Promise.allSettled(closers);
}
