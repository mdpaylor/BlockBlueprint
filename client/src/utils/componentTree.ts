import type { ComponentSort, ComponentSummary } from "../types/componentTypes";

export type ComponentIndex = {
  byId: Map<number, ComponentSummary>;
  /** Children per parent id; top-level components are under `null`. */
  childrenOf: Map<number | null, ComponentSummary[]>;
};

export function indexComponents(list: ComponentSummary[]): ComponentIndex {
  const byId = new Map<number, ComponentSummary>();
  const childrenOf = new Map<number | null, ComponentSummary[]>();

  for (const component of list) byId.set(component.id, component);

  for (const component of list) {
    // A parent missing from the list (shouldn't happen) is treated as top level.
    const parentId =
      component.parentId !== null && byId.has(component.parentId) ? component.parentId : null;
    const siblings = childrenOf.get(parentId);
    if (siblings) siblings.push(component);
    else childrenOf.set(parentId, [component]);
  }

  return { byId, childrenOf };
}

/** Ancestors of `id`, top level first; excludes the component itself. */
export function ancestors(index: ComponentIndex, id: number): ComponentSummary[] {
  const chain: ComponentSummary[] = [];
  const seen = new Set<number>([id]);
  let parentId = index.byId.get(id)?.parentId ?? null;

  while (parentId !== null && !seen.has(parentId)) {
    const parent = index.byId.get(parentId);
    if (!parent) break;
    chain.unshift(parent);
    seen.add(parentId);
    parentId = parent.parentId;
  }

  return chain;
}

/** Ids of `id` and everything below it. */
export function descendantIds(index: ComponentIndex, id: number): Set<number> {
  const ids = new Set<number>();
  const stack = [id];

  while (stack.length > 0) {
    const current = stack.pop()!;
    if (ids.has(current)) continue;
    ids.add(current);
    for (const child of index.childrenOf.get(current) ?? []) stack.push(child.id);
  }

  return ids;
}

/** Ids of the matching components plus every ancestor of a match. */
export function idsWithAncestors(index: ComponentIndex, matchIds: Iterable<number>): Set<number> {
  const ids = new Set<number>();
  for (const id of matchIds) {
    ids.add(id);
    for (const ancestor of ancestors(index, id)) ids.add(ancestor.id);
  }
  return ids;
}

// Roblox classes that act as containers: selecting one shows its contents
// in the middle panel even when it has no children yet.
export const CONTAINER_TYPES = new Set([
  "Folder",
  "Model",
  "ScreenGui",
  "Workspace",
  "Players",
  "Lighting",
  "MaterialService",
  "ReplicatedFirst",
  "ReplicatedStorage",
  "ServerScriptService",
  "ServerStorage",
  "StarterGui",
  "StarterPack",
  "StarterPlayer",
  "StarterPlayerScripts",
  "StarterCharacterScripts",
  "Teams",
  "SoundService",
  "TextChatService",
]);

// Order of Roblox services in the tree, as in Studio's Explorer and the mockup.
const SERVICE_ORDER = [
  "Workspace",
  "Players",
  "Lighting",
  "MaterialService",
  "ServerScriptService",
  "ReplicatedFirst",
  "ReplicatedStorage",
  "ServerStorage",
  "StarterGui",
  "StarterPack",
  "StarterPlayer",
  "Teams",
  "SoundService",
  "TextChatService",
];

/** Tree order: Roblox services first (Studio order), then everything else A–Z. */
export function treeComparator(a: ComponentSummary, b: ComponentSummary): number {
  const rankA = SERVICE_ORDER.indexOf(a.type);
  const rankB = SERVICE_ORDER.indexOf(b.type);
  if (rankA !== rankB) {
    if (rankA === -1) return 1;
    if (rankB === -1) return -1;
    return rankA - rankB;
  }
  return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
}

// The core of every Roblox place. Studio won't duplicate these (services are
// singletons), so neither do we. Keep in step with NON_DUPLICABLE_TYPES in
// server/.../services/component/ComponentService.java, which rejects them with 400.
const NON_DUPLICABLE_TYPES = new Set([
  ...SERVICE_ORDER,
  "StarterPlayerScripts",
  "StarterCharacterScripts",
  "Terrain",
]);

export function canDuplicate(component: { type: string }): boolean {
  return !NON_DUPLICABLE_TYPES.has(component.type);
}

export function isContainer(component: ComponentSummary): boolean {
  return component.childCount > 0 || CONTAINER_TYPES.has(component.type);
}

export type TypeGroup = "all" | "scripts" | "modules" | "ui" | "models";

/** The quick-filter chips above the panels. */
export const TYPE_GROUPS: { value: TypeGroup; label: string; types: string[] | null }[] = [
  { value: "all", label: "All Components", types: null },
  { value: "scripts", label: "Scripts", types: ["Script", "LocalScript"] },
  { value: "modules", label: "Modules", types: ["ModuleScript"] },
  {
    value: "ui",
    label: "UI",
    types: ["ScreenGui", "Frame", "TextLabel", "TextButton", "ImageLabel", "ImageButton", "AdGui"],
  },
  { value: "models", label: "Models", types: ["Model", "Part", "MeshPart"] },
];

export function componentComparator(
  sort: ComponentSort,
): (a: ComponentSummary, b: ComponentSummary) => number {
  if (sort === "title")
    return (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
  // The list has no createdAt; ids increase with creation, so newest = highest id.
  if (sort === "created") return (a, b) => b.id - a.id;
  return (a, b) => b.lastUpdated.localeCompare(a.lastUpdated);
}
