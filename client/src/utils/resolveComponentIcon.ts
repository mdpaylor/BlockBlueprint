import { Box, type LucideIcon } from "lucide-react";

const iconModules = import.meta.glob<string>(
  "../assets/roblox-component-icons/*.png",
  { eager: true, import: "default" }
);

const iconsByType: Record<string, string> = {};
for (const [path, url] of Object.entries(iconModules)) {
  const fileName = path.split("/").pop()!;
  const type = fileName.replace(/\.png$/, "");
  iconsByType[type] = url;
}

/** Roblox class names we have an icon for, A–Z; used to suggest types in forms. */
export const KNOWN_COMPONENT_TYPES: string[] = Object.keys(iconsByType).sort();

export type ComponentIconResult =
  | { kind: "image"; src: string }
  | { kind: "icon"; Icon: LucideIcon };

export function resolveComponentIcon(type: string): ComponentIconResult {
  const src = iconsByType[type];
  if (src) return { kind: "image", src };
  return { kind: "icon", Icon: Box };
}
