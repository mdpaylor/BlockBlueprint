import { useEffect, useRef, useState } from "react";
import { EllipsisVertical, type LucideIcon } from "lucide-react";

export type ActionMenuItem = {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
};

type ActionMenuProps = {
  /** Used in the button's accessible name: "Actions for {label}". */
  label: string;
  items: ActionMenuItem[];
};

/** A ⋮ button that opens a small menu. Closes on outside click, Esc or a choice. */
function ActionMenu({ label, items }: ActionMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    function handleOutsideClick(event: PointerEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setIsOpen(false);
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }

    document.addEventListener("pointerup", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerup", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  return (
    <div className="exp-card-menu" ref={menuRef}>
      <button
        type="button"
        className="exp-card-menu-button"
        aria-label={`Actions for ${label}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        <EllipsisVertical size={18} />
      </button>

      {isOpen && (
        <div className="exp-card-menu-list" role="menu">
          {items.map(({ label: itemLabel, icon: Icon, onSelect, danger }) => (
            <button
              key={itemLabel}
              type="button"
              role="menuitem"
              className={`exp-card-menu-item${danger ? " danger" : ""}`}
              onClick={() => {
                setIsOpen(false);
                onSelect();
              }}
            >
              <Icon size={15} />
              {itemLabel}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default ActionMenu;
