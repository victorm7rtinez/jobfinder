import "dotenv/config";
import path from "node:path";
import { promises as fs } from "node:fs";
import type { PrismaClient } from "@prisma/client";
import { ApplicationStatus } from "@prisma/client";
import { z } from "zod";

const envBoolean = (value: string | undefined, fallback: boolean): boolean => {
  if (value === undefined) {
    return fallback;
  }

  return ["true", "1", "yes", "on"].includes(value.toLowerCase());
};

const numericEnv = (value: string | undefined, fallback: number): number => {
  if (!value) {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};

const candidateSchema = z.object({
  name: z.string().min(1, "CANDIDATE_NAME is required"),
  email: z.string().email("CANDIDATE_EMAIL must be a valid email"),
  phone: z.string().min(1, "CANDIDATE_PHONE is required"),
  portfolio: z.string().url().optional(),
  linkedin: z.string().url().optional(),
  location: z.string().optional(),
  skills: z
    .string()
    .transform((value) =>
      value
        .split(",")
        .map((skill) => skill.trim())
        .filter(Boolean)
    ),
  tagline: z.string().optional()
});

type CandidateProfile = z.infer<typeof candidateSchema>;

function buildCoverLetter(
  job: {
    title: string;
    company: string | null;
    description: string | null;
    url: string;
    platform: string;
  },
  candidate: CandidateProfile
): string {
  const greeting = job.company ? `Hello ${job.company} team,` : "Hello,";

  const intro = [
    `I'm ${candidate.name}, a ${candidate.tagline ?? "creative technologist pivoting into full stack development"}.`,
    "I spotted your listing for a remote entry-level full stack engineer and would love to collaborate."
  ].join(" ");

  const valueStatements = [
    "I combine five years of storytelling and 3D workflow experience with modern JavaScript tooling (React, Node.js, Express, Prisma).",
    "Recently I've been building automation pipelines that scrape and filter remote freelance roles using Playwright, TypeScript, and PostgreSQL.",
    "This blend of creative systems thinking and full stack development lets me ramp quickly, ship polished UI, and iterate with cross-functional teams."
  ];

  const relevance = job.description
    ? `What caught my attention from your posting: ${job.description.slice(0, 280)}${job.description.length > 280 ? "..." : ""}`
    : "Your posting emphasizes collaboration, remote ownership, and modern web tooling—an ideal match for my experience building distributed creative-tech products.";

  const close = [
    "I'd be excited to deliver value as a reliable freelance partner.",
    `Please feel free to reach me at ${candidate.phone} or ${candidate.email}.`
  ];

  if (candidate.portfolio) {
    close.push(`You can view my work at ${candidate.portfolio}.`);
  }

  return [
    greeting,
    "",
    intro,
    "",
    valueStatements.join(" "),
    "",
    relevance,
    "",
    close.join(" "),
    "",
    "Best regards,",
    candidate.name
  ].join("\n");
}

function buildResumeSnippet(
  job: {
    title: string;
    platform: string;
    normalizedTags: string[];
    url: string;
  },
  candidate: CandidateProfile
): string {
  const focusSkills = job.normalizedTags.slice(0, 5);
  const skillsLine =
    focusSkills.length > 0
      ? `Targeted Keywords: ${focusSkills.map((skill) => `\`${skill}\``).join(", ")}`
      : "";

  return [
    `### ${job.title} (${job.platform})`,
    `- **Availability:** Remote • Freelance • ${candidate.location ?? "Open to US time zones"}`,
    `- **Contact:** ${candidate.email} • ${candidate.phone}`,
    candidate.portfolio ? `- **Portfolio:** ${candidate.portfolio}` : "",
    candidate.linkedin ? `- **LinkedIn:** ${candidate.linkedin}` : "",
    skillsLine,
    "",
    "#### Tailored Highlights",
    "- Built Node.js/TypeScript automation that scrapes and filters remote full stack gigs (Playwright, Prisma, Postgres).",
    "- Produced 3D and motion deliverables for brands like NBA 2K, SurveyMonkey, and Seagate—fast iteration with distributed teams.",
    "- Comfortable with React, Express, REST APIs, and component-driven UI design; currently completing Meta's Full-Stack Developer certification.",
    "",
    `Job URL: ${job.url}`
  ]
    .filter(Boolean)
    .join("\n");
}

async function ensureDirectories(basePath: string): Promise<void> {
  await fs.mkdir(basePath, { recursive: true });
}

async function ensureCandidate(prisma: PrismaClient, candidate: CandidateProfile) {
  return prisma.candidate.upsert({
    where: { email: candidate.email },
    update: {
      name: candidate.name,
      portfolioUrl: candidate.portfolio,
      skills: candidate.skills,
      updatedAt: new Date()
    },
    create: {
      email: candidate.email,
      name: candidate.name,
      portfolioUrl: candidate.portfolio,
      skills: candidate.skills
    }
  });
}

async function maybeConvertToResumeRecord(
  prisma: PrismaClient,
  candidateId: string,
  jobId: string,
  filePath: string,
  skills: string[]
) {
  const variantName = `Auto-${jobId.slice(0, 8)}`;
  return prisma.resume.upsert({
    where: {
      candidateId_variantName: {
        candidateId,
        variantName
      }
    },
    update: {
      filePath,
      skillsFocus: skills,
      updatedAt: new Date()
    },
    create: {
      candidateId,
      variantName,
      filePath,
      skillsFocus: skills
    }
  });
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-z0-9-_]+/gi, "-").slice(0, 64).replace(/-+$/g, "");
}

export async function customizeResume(): Promise<void> {
  const candidate = candidateSchema.parse({
    name: process.env.CANDIDATE_NAME,
    email: process.env.CANDIDATE_EMAIL,
    phone: process.env.CANDIDATE_PHONE,
    portfolio: process.env.CANDIDATE_PORTFOLIO_URL,
    linkedin: process.env.CANDIDATE_LINKEDIN_URL,
    location: process.env.CANDIDATE_LOCATION,
    skills: process.env.CANDIDATE_SKILLS ?? "",
    tagline: process.env.CANDIDATE_TAGLINE
  });

  const approvalRequired = envBoolean(process.env.AUTO_APPLY_APPROVAL_REQUIRED, true);
  const maxPerDay = numericEnv(process.env.AUTO_APPLY_MAX_PER_DAY, 3);
  const savePath = process.env.AUTO_APPLY_SAVE_PATH ?? "./outputs/applications";

  const { PrismaClient: Prisma } = await import("@prisma/client");
  const prisma = new Prisma();

  try {
    await ensureDirectories(savePath);

    const candidateRecord = await ensureCandidate(prisma, candidate);

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const todayCount = await prisma.application.count({
      where: {
        candidateId: candidateRecord.id,
        createdAt: { gte: startOfDay }
      }
    });

    if (todayCount >= maxPerDay) {
      console.info(
        "[resume] Daily cap reached (%d/%d). Skipping generation.",
        todayCount,
        maxPerDay
      );
      return;
    }

    const pendingJobs = await prisma.job.findMany({
      where: {
        applications: {
          none: {
            candidateId: candidateRecord.id
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      },
      take: maxPerDay - todayCount
    });

    if (pendingJobs.length === 0) {
      console.info("[resume] No new jobs found that require application assets.");
      return;
    }

    let processed = 0;

    for (const job of pendingJobs) {
      const folderName = `${job.platform.toLowerCase()}-${sanitizeFileName(job.title)}-${job.id.slice(0, 6)}`;
      const folderPath = path.join(savePath, folderName);
      await ensureDirectories(folderPath);

      const coverLetterContent = buildCoverLetter(
        {
          title: job.title,
          company: job.company,
          description: job.description,
          url: job.url,
          platform: job.platform
        },
        candidate
      );

      const resumeSnippet = buildResumeSnippet(
        {
          title: job.title,
          platform: job.platform,
          normalizedTags: job.keywords,
          url: job.url
        },
        candidate
      );

      const metadata = {
        jobId: job.id,
        platform: job.platform,
        title: job.title,
        company: job.company,
        url: job.url,
        generatedAt: new Date().toISOString(),
        approvalRequired,
        dryRun: process.env.SCRAPER_AUTO_DRY_RUN === "true"
      };

      await Promise.all([
        fs.writeFile(path.join(folderPath, "cover-letter.md"), coverLetterContent, "utf-8"),
        fs.writeFile(path.join(folderPath, "resume-snippet.md"), resumeSnippet, "utf-8"),
        fs.writeFile(path.join(folderPath, "metadata.json"), JSON.stringify(metadata, null, 2), "utf-8")
      ]);

      const resumeRecord = await maybeConvertToResumeRecord(
        prisma,
        candidateRecord.id,
        job.id,
        path.relative(process.cwd(), path.join(folderPath, "resume-snippet.md")),
        candidate.skills
      );

      const status = approvalRequired
        ? ApplicationStatus.READY_TO_SUBMIT
        : ApplicationStatus.READY_TO_SUBMIT;

      await prisma.application.upsert({
        where: {
          candidateId_jobId: {
            candidateId: candidateRecord.id,
            jobId: job.id
          }
        },
        update: {
          resumeId: resumeRecord.id,
          status,
          summary: `Auto-generated materials prepared at ${metadata.generatedAt}`,
          notes: `Assets stored at ${folderPath}`,
          notificationLog: {
            approvalRequired,
            folderPath,
            coverLetter: "cover-letter.md",
            resumeSnippet: "resume-snippet.md"
          }
        },
        create: {
          candidateId: candidateRecord.id,
          jobId: job.id,
          resumeId: resumeRecord.id,
          status,
          summary: `Auto-generated materials prepared at ${metadata.generatedAt}`,
          notes: `Assets stored at ${folderPath}`,
          notificationLog: {
            approvalRequired,
            folderPath,
            coverLetter: "cover-letter.md",
            resumeSnippet: "resume-snippet.md"
          }
        }
      });

      processed += 1;
      console.info(
        "[resume] Prepared application assets for '%s' (%s). Stored in %s",
        job.title,
        job.platform,
        folderPath
      );
    }

    console.info(
      "[resume] Completed material generation for %d job(s). %d remaining before hitting daily cap of %d.",
      processed,
      Math.max(0, maxPerDay - (todayCount + processed)),
      maxPerDay
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  customizeResume().catch((error) => {
    console.error("[resume] Failed to customize materials:", error);
    process.exitCode = 1;
  });
}
