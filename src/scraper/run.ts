import { deduplicateJobs } from "../jobs/deduplicate";
import { persistJobsToDatabase, closePersistence } from "../jobs/persist";
import { processJobs } from "../jobs/process-pipeline";
import { ProcessedJobPosting } from "../jobs/types";
import { filterRelevantJobs } from "../jobs/filter";
import { scrapeUpwork } from "./upwork";

export interface RunScraperOptions {
  dryRun?: boolean;
  searchTerm?: string;
  limit?: number;
  persist?: boolean;
}

export async function runScraper(
  options: RunScraperOptions = {}
): Promise<ProcessedJobPosting[]> {
  const { dryRun = false, searchTerm, limit = 12, persist = true } = options;

  if (dryRun) {
    console.info("[scraper] Dry run mode enabled – no remote requests will be made.");
  }

  try {
    const rawJobs = await scrapeUpwork({
      dryRun,
      searchTerm: searchTerm ?? process.env.SCRAPER_UPWORK_SEARCH_TERM,
      limit
    });

    const processedJobs = processJobs(rawJobs);
    const relevantJobs = filterRelevantJobs(processedJobs);
    console.info(
      "[scraper] Filtered %d/%d jobs matching remote entry-level full stack freelance criteria.",
      relevantJobs.length,
      processedJobs.length
    );
    const uniqueJobs = deduplicateJobs(relevantJobs);

    if (!dryRun && persist) {
      const stored = await persistJobsToDatabase(uniqueJobs);
      console.info(
        `[scraper] Persisted ${stored}/${uniqueJobs.length} jobs to the database.`
      );
    } else {
      console.info(
        "[scraper] Processed %d jobs without persistence.",
        uniqueJobs.length
      );
    }

    return uniqueJobs;
  } finally {
    await closePersistence();
  }
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const options: RunScraperOptions = {};

  for (const arg of args) {
    if (arg === "--dry-run") {
      options.dryRun = true;
    } else if (arg.startsWith("--search=")) {
      options.searchTerm = arg.replace("--search=", "");
    } else if (arg.startsWith("--limit=")) {
      const parsed = Number(arg.replace("--limit=", ""));
      if (!Number.isNaN(parsed) && parsed > 0) {
        options.limit = parsed;
      }
    } else if (arg === "--no-persist") {
      options.persist = false;
    }
  }

  runScraper(options)
    .then((jobs) => {
      console.info("[scraper] Completed. Sample payload:", jobs.slice(0, 3));
    })
    .catch((error) => {
      console.error("[scraper] Failed:", error instanceof Error ? error.message : error);
      process.exitCode = 1;
    });
}
