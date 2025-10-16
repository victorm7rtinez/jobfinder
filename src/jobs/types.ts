export type JobCategory =
  | "OTHER"
  | "MOTION_GRAPHICS"
  | "THREE_D_ANIMATION"
  | "COMPUTER_SCIENCE"
  | "UI_UX_DESIGN"
  | "GAME_DEVELOPMENT";

export type JobPlatform =
  | "UPWORK"
  | "FREELANCER"
  | "FIVERR"
  | "BEHANCE"
  | "ARTSTATION"
  | "DRIBBBLE"
  | "UNITY_CONNECT"
  | "GITHUB_JOBS"
  | "OTHER";

export interface RawJobPosting {
  platform: JobPlatform;
  externalId?: string;
  title: string;
  company?: string;
  location?: string;
  url: string;
  description?: string;
  budgetMin?: number;
  budgetMax?: number;
  currency?: string;
  postedAt?: string;
  tags: string[];
  isRemote?: boolean;
}

export interface ProcessedJobPosting extends RawJobPosting {
  category: JobCategory;
  normalizedTags: string[];
  summary: string;
}
