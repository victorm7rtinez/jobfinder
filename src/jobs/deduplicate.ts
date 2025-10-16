import { ProcessedJobPosting } from "./types";

export function deduplicateJobs(jobs: ProcessedJobPosting[]): ProcessedJobPosting[] {
  const seen = new Map<string, ProcessedJobPosting>();

  for (const job of jobs) {
    const key = job.externalId
      ? `${job.platform}:${job.externalId}`
      : job.url;

    const existing = seen.get(key);
    if (!existing) {
      seen.set(key, job);
      continue;
    }

    const existingScore = existing.normalizedTags.length;
    const incomingScore = job.normalizedTags.length;

    if (incomingScore > existingScore) {
      seen.set(key, job);
    }
  }

  return Array.from(seen.values());
}

if (require.main === module) {
  const deduped = deduplicateJobs([
    {
      platform: "UPWORK",
      externalId: "abc",
      title: "Motion designer",
      url: "https://example.com/1",
      tags: ["design"],
      normalizedTags: ["design"],
      category: "MOTION_GRAPHICS",
      summary: "Demo job"
    },
    {
      platform: "UPWORK",
      externalId: "abc",
      title: "Motion designer",
      url: "https://example.com/1",
      tags: ["design", "after effects"],
      normalizedTags: ["design", "after effects"],
      category: "MOTION_GRAPHICS",
      summary: "Demo job with extra tags"
    }
  ]);

  console.dir(deduped, { depth: null });
}
