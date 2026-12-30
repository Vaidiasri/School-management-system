import "dotenv/config";
import { migrateControlDb, migrateFleet } from "./migrate.js";
import { runSeeds } from "./seed.js";

const mode = process.argv[2] ?? "all";

async function main() {
  switch (mode) {
    case "control":
      await migrateControlDb();
      break;
    case "fleet":
      await migrateFleet();
      break;
    case "seed":
      await runSeeds();
      break;
    case "all":
      await migrateControlDb();
      await migrateFleet();
      await runSeeds();
      break;
    default:
      throw new Error(`Unknown mode "${mode}". Use: control | fleet | seed | all`);
  }
}

main().catch((err) => {
  console.error("[migrator] FAILED:", err);
  process.exit(1);
});
