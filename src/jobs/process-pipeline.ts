import { ProcessedJobPosting, RawJobPosting, JobCategory } from "./types";

const CATEGORY_KEYWORDS: Record<JobCategory, string[]> = {
  OTHER: [],
  MOTION_GRAPHICS: [
    "after effects",
    "motion design",
    "explainer",
    "animation",
    "motion graphics"
  ],
  THREE_D_ANIMATION: [
    "blender",
    "maya",
    "cinema 4d",
    "3d artist",
    "rigging",
    "unreal"
  ],
  COMPUTER_SCIENCE: [
    "python",
    "javascript",
    "typescript",
    "backend",
    "full stack",
    "full-stack",
    "ml",
    "ai"
  ],
  UI_UX_DESIGN: [
    "figma",
    "user experience",
    "wireframe",
    "prototype",
    "ui/ux",
    "design system"
  ],
  GAME_DEVELOPMENT: [
    "unity",
    "unreal engine",
    "level design",
    "gameplay",
    "c#",
    "c++",
    "vr",
    "ar"
  ]
};

const REMOTE_TERMS = ["remote", "work from home", "distributed", "anywhere"];

function normalize(text: string): string {
  return text.trim().toLowerCase();
}

function guessCategory(job: RawJobPosting): JobCategory {
  const haystack = [
    job.title,
    job.description ?? "",
    job.tags.join(" ")
  ]
    .join(" ")
    .toLowerCase();

  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS) as [
    JobCategory,
    string[]
  ][]) {
    if (keywords.some((keyword) => haystack.includes(keyword))) {
      return category;
    }
  }

  return "OTHER";
}

function buildSummary(description?: string): string {
  if (!description) {
    return "No description provided.";
  }

  const maxLength = 220;
  const trimmed = description.replace(/\s+/g, " ").trim();
  return trimmed.length <= maxLength
    ? trimmed
    : `${trimmed.slice(0, maxLength)}…`;
}

export function processJobs(rawJobs: RawJobPosting[]): ProcessedJobPosting[] {
  return rawJobs.map<ProcessedJobPosting>((job) => {
    const normalizedTags = Array.from(
      new Set(
        job.tags
          .map((tag) => normalize(tag))
          .filter((tag) => tag.length > 0)
      )
    );

    const category = guessCategory(job);
    const textForRemote = [
      job.title,
      job.description ?? "",
      job.tags.join(" ")
    ]
      .join(" ")
      .toLowerCase();

    const isRemote =
      job.isRemote ?? REMOTE_TERMS.some((term) => textForRemote.includes(term));

    return {
      ...job,
      category,
      isRemote,
      normalizedTags,
      summary: buildSummary(job.description)
    };
  });
}

if (require.main === module) {
  const demoJobs: RawJobPosting[] = [
    {
      platform: "UPWORK",
      title: "Unity developer for VR prototype",
      url: "https://example.com/demo",
      description: "Looking for a Unity developer to build a VR interaction demo.",
      tags: ["Unity", "VR", "Prototyping"]
    }
  ];

  const processed = processJobs(demoJobs);
  console.dir(processed, { depth: null });
}
