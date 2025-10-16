import "dotenv/config";
import { ApplicationStatus } from "@prisma/client";

const toBoolean = (value: string | undefined, fallback: boolean): boolean => {
  if (value === undefined) {
    return fallback;
  }

  return ["true", "1", "yes", "on"].includes(value.toLowerCase());
};

export async function runBatchApplications(): Promise<void> {
  const candidateEmail = process.env.CANDIDATE_EMAIL;
  if (!candidateEmail) {
    console.error("[apply] CANDIDATE_EMAIL is not configured. Update your .env file.");
    return;
  }

  const approvalRequired = toBoolean(process.env.AUTO_APPLY_APPROVAL_REQUIRED, true);
  const notificationTarget = process.env.AUTO_APPLY_NOTIFICATION_EMAIL ?? candidateEmail;

  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();

  try {
    const candidate = await prisma.candidate.findUnique({
      where: { email: candidateEmail }
    });

    if (!candidate) {
      console.warn(
        "[apply] No candidate record found for %s. Run `npm run resume:customize` first.",
        candidateEmail
      );
      return;
    }

    const pendingApplications = await prisma.application.findMany({
      where: {
        candidateId: candidate.id,
        status: ApplicationStatus.READY_TO_SUBMIT
      },
      include: {
        job: true,
        resume: true
      },
      orderBy: {
        createdAt: "asc"
      }
    });

    if (pendingApplications.length === 0) {
      console.info("[apply] No pending applications ready for submission.");
      return;
    }

    if (approvalRequired) {
      console.info(
        "[apply] %d application(s) await manual approval before submission.",
        pendingApplications.length
      );
      for (const application of pendingApplications) {
        console.info(
          "- %s (%s) • materials: %s",
          application.job.title,
          application.job.platform,
          application.notes ?? "See outputs directory"
        );
      }
      console.info(
        "[apply] Review the generated assets in %s, then submit manually via %s.",
        process.env.AUTO_APPLY_SAVE_PATH ?? "./outputs/applications",
        notificationTarget
      );
      return;
    }

    const submittedAt = new Date();
    for (const application of pendingApplications) {
      await prisma.application.update({
        where: { id: application.id },
        data: {
          status: ApplicationStatus.SUBMITTED,
          submittedAt,
          notes: `${application.notes ?? ""}\nAuto-submitted on ${submittedAt.toISOString()}`.trim()
        }
      });

      console.info(
        "[apply] Marked application for '%s' (%s) as SUBMITTED (simulated).",
        application.job.title,
        application.job.platform
      );
    }

    console.info(
      "[apply] Completed automated submission pass for %d application(s).",
      pendingApplications.length
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  runBatchApplications().catch((error) => {
    console.error("[apply] Batch submission failed:", error);
    process.exitCode = 1;
  });
}
