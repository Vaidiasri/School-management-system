import path from "node:path";
import { fileURLToPath } from "node:url";

export * from "./schema.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const CONTROL_MIGRATIONS_DIR = path.resolve(__dirname, "../drizzle");

