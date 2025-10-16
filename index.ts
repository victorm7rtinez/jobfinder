import "dotenv/config";
import path from "node:path";
import express, { Request, Response } from "express";
import { runScraper } from "./src/scraper/run";
import { fetchRecentJobs } from "./src/jobs/persist";
import { customizeResume } from "./src/resume/customize";
import { runBatchApplications } from "./src/apply/batch-submit";
import cors from 'cors';

const app = express();
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());
// remove accidental shell lines that were inserted here:
// cd /Users/jchen/jobfinder
// npm run dev

// normalize multiple slashes and collapse duplicate /api segments (e.g. /api//api/... -> /api/...)
app.use((req, _res, next) => {
  req.url = req.url.replace(/\/{2,}/g, '/');
  req.url = req.url.replace(/(\/api)+/g, '/api');
  next();
});

const frontendPath = path.join(process.cwd(), "frontend");
app.use("/dashboard", express.static(frontendPath, { index: false }));
app.get(["/dashboard", "/dashboard/*"], (_req: Request, res: Response) => {
  res.sendFile(path.join(frontendPath, "index.html"));
});

const port = Number(process.env.PORT ?? 4000);

app.get("/health", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    uptime: process.uptime(),
    environment: process.env.NODE_ENV ?? "development"
  });
});

app.get("/", (_req: Request, res: Response) => {
  res.json({
    message: "Welcome to JobFinder",
    focusAreas: ["Remote Entry-Level Full Stack Engineering"],
    docs: "See README.md for the implementation roadmap."
  });
});

app.get("/api/jobs", async (_req: Request, res: Response) => {
  try {
    const jobs = await fetchRecentJobs(50);
    res.json({
      count: jobs.length,
      jobs
    });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : "Unable to fetch jobs"
    });
  }
});

app.post("/api/scrape/upwork", async (req: Request, res: Response) => {
  const { dryRun = false, searchTerm, limit, persist = true } = req.body ?? {};

  try {
    const jobs = await runScraper({
      dryRun: Boolean(dryRun),
      searchTerm: typeof searchTerm === "string" ? searchTerm : undefined,
      limit: typeof limit === "number" ? limit : undefined,
      persist: Boolean(persist)
    });

    res.json({
      count: jobs.length,
      jobs
    });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : "Upwork scraping failed"
    });
  }
});

app.post("/api/tools/resume", async (_req: Request, res: Response) => {
  try {
    await customizeResume();
    res.json({ status: "ok", message: "Application materials generated." });
  } catch (error) {
    res.status(500).json({
      error:
        error instanceof Error ? error.message : "Failed to generate application materials."
    });
  }
});

app.post("/api/tools/apply", async (_req: Request, res: Response) => {
  try {
    await runBatchApplications();
    res.json({ status: "ok", message: "Batch application workflow executed." });
  } catch (error) {
    res.status(500).json({
      error:
        error instanceof Error ? error.message : "Failed to execute batch application workflow."
    });
  }
});

app.listen(port, () => {
  // Log minimal boot info for quick verification during development.
  console.log(`JobFinder API listening on http://localhost:${port}`);
});
