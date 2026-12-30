import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url:
      process.env.CONTROL_DATABASE_URL ??
      "postgresql://sms_control:sms_control_dev@localhost:5432/sms_control",
  },
});
