const LABELS: Record<string, string> = {
  Animation: "Animations",
  BindableEvent: "Bindable Events",
  BindableFunction: "Bindable Functions",
  Folder: "Folders",
  Frame: "Frames",
  ImageButton: "Image Buttons",
  ImageLabel: "Image Labels",
  LocalScript: "Local Scripts",
  MeshPart: "Mesh Parts",
  Model: "Models",
  ModuleScript: "Module Scripts",
  Part: "Parts",
  RemoteEvent: "Remote Events",
  RemoteFunction: "Remote Functions",
  ScreenGui: "Screen GUIs",
  Script: "Server Scripts",
  Sound: "Sounds",
  TextButton: "Text Buttons",
  TextLabel: "Text Labels",
  Tool: "Tools",
};

// Display name for a Roblox class name, e.g. "ModuleScript" -> "Module Scripts".
// Unknown types fall back to splitting the PascalCase name and adding an "s".
export function componentTypeLabel(type: string): string {
  return LABELS[type] ?? `${type.replace(/([a-z])([A-Z])/g, "$1 $2")}s`;
}
