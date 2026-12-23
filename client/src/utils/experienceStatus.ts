import type { ExperienceStatus } from "../types/experienceTypes";

export const EXPERIENCE_STATUSES: ExperienceStatus[] = [
  "PLANNED",
  "IN_PROGRESS",
  "LIVE",
];

export const EXPERIENCE_STATUS_DISPLAY: Record<
  ExperienceStatus,
  { label: string; color: string }
> = {
  PLANNED: { label: "Planned", color: "#f59e0b" },
  IN_PROGRESS: { label: "In Progress", color: "#1677ff" },
  LIVE: { label: "Live", color: "#22c55e" },
};
