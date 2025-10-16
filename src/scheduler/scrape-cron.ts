import "dotenv/config";
import { setTimeout as sleep } from "node:timers/promises";
import { runScraper } from "../scraper/run";

function parseBoolean(value: string | undefined, fallback = false): boolean {
  if (value === undefined) {
    return fallback;
  }

  return ["true", "1", "yes", "on"].includes(value.toLowerCase());
}

function parseNumber(value: string | undefined, fallback: number): number {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const autoEnabled = parseBoolean(process.env.SCRAPER_AUTO_ENABLED, false);
const intervalMinutes = parseNumber(process.env.SCRAPER_INTERVAL_MINUTES, 360);
const autoLimit = parseNumber(process.env.SCRAPER_AUTO_LIMIT, 20);
const dryRun = parseBoolean(process.env.SCRAPER_AUTO_DRY_RUN, false);
const autoGenerateMaterials = parseBoolean(
  process.env.AUTO_APPLY_GENERATE_MATERIALS,
  true
);
const autoSubmitEnabled = parseBoolean(process.env.AUTO_APPLY_AUTO_SUBMIT, false);

if (!autoEnabled) {
  console.info(
    "[scheduler] SCRAPER_AUTO_ENABLED is false. Exiting without scheduling runs."
  );
  process.exit(0);
}

let isRunning = false;

async function executeScraper(): Promise<void> {
  if (isRunning) {
    console.warn("[scheduler] Previous scraper run still in progress. Skipping.");
    return;
  }

  isRunning = true;
  const startedAt = new Date();
  console.info("[scheduler] Starting scraper run at %s", startedAt.toISOString());

  try {
    const jobs = await runScraper({
      dryRun,
      searchTerm: process.env.SCRAPER_UPWORK_SEARCH_TERM,
      limit: autoLimit,
      persist: !dryRun
    });

    console.info(
      "[scheduler] Completed scraper run. %d jobs returned. Dry run: %s",
      jobs.length,
      dryRun
    );

    if (autoGenerateMaterials) {
      const { customizeResume } = await import("../resume/customize");
      await customizeResume();

      if (autoSubmitEnabled) {
        const { runBatchApplications } = await import("../apply/batch-submit");
        await runBatchApplications();
      }
    }
  } catch (error) {
    console.error(
      "[scheduler] Scraper run failed:",
      error instanceof Error ? error.message : error
    );
  } finally {
    isRunning = false;
  }
}

async function main(): Promise<void> {
  const intervalMs = intervalMinutes * 60 * 1000;
  console.info(
    "[scheduler] Automatic scraping enabled. Interval: %d minutes. Limit: %d. Dry run: %s",
    intervalMinutes,
    autoLimit,
    dryRun
  );

  await executeScraper();

  for (;;) {
    await sleep(intervalMs);
    await executeScraper();
  }
}

void main();
