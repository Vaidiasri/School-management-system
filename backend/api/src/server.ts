import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { closeAllPools } from "./lib/tenant.js";

const app = createApp();
const server = app.listen(env.PORT, "0.0.0.0", () => {
  logger.info(
    { port: env.PORT, env: env.NODE_ENV },
    "SMS Express 5 API listening"
  );
});

async function shutdown(signal: string) {
  logger.info({ signal }, "Graceful shutdown initiated");
  server.close(async () => {
    await closeAllPools();
    logger.info("HTTP server and DB pools closed cleanly");
    process.exit(0);
  });
  setTimeout(() => {
    logger.error("Forced shutdown after timeout");
    process.exit(1);
  }, 10_000).unref();
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
