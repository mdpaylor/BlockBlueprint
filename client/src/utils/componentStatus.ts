import type { ComponentStatus, RelationshipType } from "../types/componentTypes";

export const COMPONENT_STATUSES: ComponentStatus[] = ["ACTIVE", "PLANNED", "DEPRECATED"];

export const COMPONENT_STATUS_DISPLAY: Record<ComponentStatus, { label: string; color: string }> = {
  ACTIVE: { label: "Active", color: "#22c55e" },
  PLANNED: { label: "Planned", color: "#f59e0b" },
  DEPRECATED: { label: "Deprecated", color: "#94a3b8" },
};

export const RELATIONSHIP_TYPES: RelationshipType[] = [
  "USES",
  "CALLS",
  "REQUIRES",
  "PARENTS",
  "REFERENCES",
];

/** How a link reads from each end, e.g. "Uses" / "Used by". */
export const RELATIONSHIP_DISPLAY: Record<RelationshipType, { outgoing: string; incoming: string }> = {
  USES: { outgoing: "Uses", incoming: "Used by" },
  CALLS: { outgoing: "Calls", incoming: "Called by" },
  REQUIRES: { outgoing: "Requires", incoming: "Required by" },
  PARENTS: { outgoing: "Parent of", incoming: "Child of" },
  REFERENCES: { outgoing: "References", incoming: "Referenced by" },
};
