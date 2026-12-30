import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url:
      process.env.SCHOOL_ALPHA_DB_URL ??
      "postgresql://sms_school_alpha:sms_alpha_dev@localhost:5432/sms_school_alpha",
  },
});
