import { randomBytes, scryptSync } from "node:crypto";

// Matches backend/api/src/lib/auth.ts format: `${saltHex}:${derivedHex}`
export function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plain, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}
