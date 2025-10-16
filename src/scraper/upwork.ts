import { chromium } from "playwright";
import { RawJobPosting } from "../jobs/types";

export interface UpworkScraperOptions {
  searchTerm?: string;
  limit?: number;
  headless?: boolean;
  dryRun?: boolean;
}

function parseExternalIdFromUrl(url: string): string | undefined {
  const match = url.match(/jobs\/~([A-Za-z0-9]+)/);
  return match?.[1] ? `~${match[1]}` : undefined;
}

function deriveHeadlessSetting(explicit?: boolean): boolean {
  if (typeof explicit === "boolean") {
    return explicit;
  }

  const env = process.env.PLAYWRIGHT_HEADLESS;
  if (env === undefined) {
    return true;
  }

  return env.toLowerCase() !== "false";
}

export async function scrapeUpwork(
  options: UpworkScraperOptions = {}
): Promise<RawJobPosting[]> {
  const { dryRun = false, searchTerm = "motion graphics", limit = 12 } = options;

  if (dryRun) {
    return [
      {
        platform: "UPWORK",
        title: "Entry-Level Full Stack Engineer for SaaS MVP",
        url: "https://www.upwork.com/jobs/~dryrun1",
        description:
          "Remote freelance project building the first version of our SaaS MVP. Looking for a junior engineer comfortable with React and Node.js.",
        tags: ["Full Stack", "React", "Node.js", "Freelance", "Remote"],
        externalId: "~dryrun1",
        postedAt: new Date().toISOString(),
        isRemote: true
      },
      {
        platform: "UPWORK",
        title: "Junior MERN Stack Developer (Contract, Remote)",
        url: "https://www.upwork.com/jobs/~dryrun2",
        description:
          "Looking for a junior full stack engineer to help extend a MERN stack product. 20 hrs/week, fully remote, contract engagement.",
        tags: ["Full Stack", "MERN", "Contract", "Remote"],
        externalId: "~dryrun2",
        postedAt: new Date().toISOString(),
        isRemote: true
      }
    ];
  }

  const headless = deriveHeadlessSetting(options.headless);
  const browser = await chromium.launch({
    headless,
    proxy: process.env.PLAYWRIGHT_PROXY_URL
      ? { server: process.env.PLAYWRIGHT_PROXY_URL }
      : undefined
  });

  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36"
  });

  const page = await context.newPage();
  const searchUrl = `https://www.upwork.com/nx/jobs/search/?q=${encodeURIComponent(
    searchTerm
  )}&sort=recency`;

  try {
    await page.goto(searchUrl, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle");

    const scraped = await page.$$eval(
      'section[data-test="job-tile-list"] article',
      (cardNodes: HTMLElement[], max: number) =>
        cardNodes.slice(0, max ?? cardNodes.length).map((card) => {
          const titleAnchor = card.querySelector<HTMLAnchorElement>(
            'a[data-test="job-tile-title"]'
          );
          const title = titleAnchor?.textContent?.trim() ?? "Untitled Job";
          const url = titleAnchor?.href ?? "";

          const descriptionElement = card.querySelector<HTMLElement>(
            '[data-test="job-description-text"]'
          );
          const description = descriptionElement?.textContent?.trim() ?? undefined;

          const companyElement = card.querySelector<HTMLElement>(
            '[data-test="client-name"]'
          );
          const company = companyElement?.textContent?.trim() || undefined;

          const locationElement = card.querySelector<HTMLElement>(
            '[data-test="client-country"]'
          );
          const location = locationElement?.textContent?.trim() || undefined;

          const isRemote =
            card.querySelector('[data-test="job-tile-remote"]') !== null;

          const postedAtElement = card.querySelector<HTMLElement>(
            '[data-test="job-pub-date"]'
          );
          const postedAt = postedAtElement?.getAttribute("datetime") ?? undefined;

          const tagElements = Array.from(
            card.querySelectorAll<HTMLAnchorElement>('a[data-test="job-skill"]')
          );
          const tags = tagElements
            .map((tag) => tag.textContent?.trim() ?? "")
            .filter((tag): tag is string => Boolean(tag));

          return {
            platform: "UPWORK" as const,
            title,
            url,
            description,
            company,
            location,
            tags,
            postedAt,
            isRemote
          };
        }) as RawJobPosting[],
      limit
    );

    return scraped.map((job) => ({
      ...job,
      externalId: parseExternalIdFromUrl(job.url),
      currency: undefined,
      budgetMin: undefined,
      budgetMax: undefined
    }));
  } catch (error) {
    console.error(
      "[scraper] Upwork scraping failed:",
      error instanceof Error ? error.message : error
    );
    return [];
  } finally {
    await browser.close();
  }
}
