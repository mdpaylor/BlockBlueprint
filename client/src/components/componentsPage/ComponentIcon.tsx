import { resolveComponentIcon } from "../../utils/resolveComponentIcon";

type ComponentIconProps = {
  type: string;
  size?: number;
  className?: string;
};

/** The Roblox class icon for a component type, or a generic box if we have none. */
function ComponentIcon({ type, size = 18, className = "comp-icon" }: ComponentIconProps) {
  const icon = resolveComponentIcon(type);

  if (icon.kind === "image") {
    return (
      <img src={icon.src} alt="" width={size} height={size} className={className} aria-hidden="true" />
    );
  }

  return <icon.Icon size={size} className={className} aria-hidden="true" />;
}

export default ComponentIcon;
