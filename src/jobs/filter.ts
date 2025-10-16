import { ProcessedJobPosting } from "./types";

const FULL_STACK_TERMS = [
  "full stack",
  "full-stack",
  "mern",
  "mean",
  "node.js",
  "nodejs",
  "express",
  "react",
  "next.js",
  "nextjs",
  "typescript",
  "javascript",
  "postgres",
  "graphql",
  "rest api"
];

const ENTRY_LEVEL_TERMS = ["entry level", "entry-level", "junior", "associate", "graduate"];

const FREELANCE_TERMS = ["freelance", "contract", "gig", "consultant", "independent"];

const REMOTE_TERMS = ["remote", "work from home", "distributed", "anywhere"];

const SENIOR_EXCLUSION_TERMS = [
  "senior",
  "staff",
  "principal",
  "lead",
  "manager",
  "director"
];

function textIncludes(text: string, term: string): boolean {
  return text.includes(term);
}

function anyMatch(text: string, terms: string[]): boolean {
  return terms.some((term) => textIncludes(text, term));
}

function tagsMatch(tags: string[], terms: string[]): boolean {
  return tags.some((tag) => terms.some((term) => tag.includes(term)));
}

export function filterRelevantJobs(jobs: ProcessedJobPosting[]): ProcessedJobPosting[] {
  return jobs.filter((job) => {
    const haystack = [
      job.title,
      job.summary,
      job.description ?? "",
      job.tags.join(" "),
      job.normalizedTags.join(" ")
    ]
      .join(" ")
      .toLowerCase();

    const normalizedTags = job.normalizedTags;

    const hasFullStackSignal =
      anyMatch(haystack, FULL_STACK_TERMS) || tagsMatch(normalizedTags, FULL_STACK_TERMS);

    const isExplicitlyRemote = job.isRemote || anyMatch(haystack, REMOTE_TERMS);

    const isEntryLevel =
      anyMatch(haystack, ENTRY_LEVEL_TERMS) && !anyMatch(haystack, SENIOR_EXCLUSION_TERMS);

    const isFreelance = anyMatch(haystack, FREELANCE_TERMS);

    return hasFullStackSignal && isExplicitlyRemote && isEntryLevel && isFreelance;
  });
}
