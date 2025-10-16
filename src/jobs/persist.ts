import type { PrismaClient } from "@prisma/client";
import { ProcessedJobPosting } from "./types";

let prisma: PrismaClient | null = null;

async function loadPrismaClient(): Promise<PrismaClient | null> {
  if (!process.env.DATABASE_URL) {
    console.warn(
      "[jobs] DATABASE_URL not set – skipping persistence. Update your .env to enable database storage."
    );
    return null;
  }

  if (prisma) {
    return prisma;
  }

  const { PrismaClient: PrismaClientConstructor } = await import("@prisma/client");
  prisma = new PrismaClientConstructor();
  return prisma;
}

export async function persistJobsToDatabase(
  jobs: ProcessedJobPosting[]
): Promise<number> {
  const client = await loadPrismaClient();
  if (!client) {
    return 0;
  }

  let stored = 0;

  for (const job of jobs) {
    try {
      await client.job.upsert({
        where: {
          url: job.url
        },
        create: {
          platform: job.platform,
          externalId: job.externalId,
          title: job.title,
          company: job.company,
          location: job.location,
          url: job.url,
          description: job.description,
          postedAt: job.postedAt ? new Date(job.postedAt) : undefined,
          category: job.category,
          keywords: job.normalizedTags,
          compensation: job.currency
            ? `${job.currency} ${job.budgetMin ?? ""}-${job.budgetMax ?? ""}`.replace(
                /-$/,
                ""
              )
            : job.currency,
          currency: job.currency,
          budgetMin: job.budgetMin,
          budgetMax: job.budgetMax,
          isRemote: job.isRemote ?? false,
          metadata: {
            tags: job.tags
          }
        },
        update: {
          title: job.title,
          company: job.company,
          location: job.location,
          description: job.description,
          postedAt: job.postedAt ? new Date(job.postedAt) : undefined,
          category: job.category,
          keywords: job.normalizedTags,
          compensation: job.currency
            ? `${job.currency} ${job.budgetMin ?? ""}-${job.budgetMax ?? ""}`.replace(
                /-$/,
                ""
              )
            : job.currency,
          currency: job.currency,
          budgetMin: job.budgetMin,
          budgetMax: job.budgetMax,
          isRemote: job.isRemote ?? false,
          metadata: {
            tags: job.tags
          }
        }
      });
      stored += 1;
    } catch (error) {
      console.error(
        `[jobs] Failed to upsert job ${job.url}. Reason:`,
        error instanceof Error ? error.message : error
      );
    }
  }

  return stored;
}

export async function fetchRecentJobs(limit = 50): Promise<
  {
    id: string;
    title: string;
    company: string | null;
    url: string;
    category: string;
    platform: string;
    postedAt: Date | null;
    scrapedAt: Date;
    keywords: string[];
  }[]
> {
  const client = await loadPrismaClient();
  if (!client) {
    return [];
  }

  return client.job.findMany({
    orderBy: [
      {
        postedAt: "desc"
      },
      {
        createdAt: "desc"
      }
    ],
    take: limit,
    select: {
      id: true,
      title: true,
      company: true,
      url: true,
      category: true,
      platform: true,
      postedAt: true,
      scrapedAt: true,
      keywords: true
    }
  });
}

export async function closePersistence(): Promise<void> {
  if (!prisma) {
    return;
  }

  await prisma.$disconnect();
  prisma = null;
}
