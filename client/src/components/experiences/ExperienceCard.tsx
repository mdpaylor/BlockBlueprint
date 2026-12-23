import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Box,
  CircleCheck,
  ClipboardCheck,
  Clock,
  EllipsisVertical,
  Gamepad2,
  Pencil,
  Rocket,
  Tag,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import type { Experience } from "../../types/experienceTypes";
import { EXPERIENCE_STATUS_DISPLAY } from "../../utils/experienceStatus";
import { formatDate } from "../../utils/formatDate";

export type ExperienceView = "grid" | "list";

type ExperienceCardProps = {
  experience: Experience;
  view: ExperienceView;
  isActive: boolean;
  onOpen: (experience: Experience) => void;
  onEdit: (experience: Experience) => void;
  onDelete: (experience: Experience) => void;
};

function formatVersion(version: string | null) {
  if (!version) return "No release yet";
  return /^v/i.test(version) ? version : `v${version}`;
}

function ExperienceCard({
  experience,
  view,
  isActive,
  onOpen,
  onEdit,
  onDelete,
}: ExperienceCardProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const status = EXPERIENCE_STATUS_DISPLAY[experience.status];
  const statusStyle = {
    color: status.color,
    borderColor: `${status.color}80`,
    background: `${status.color}1f`,
  };

  const stats: { label: string; value: number; icon: LucideIcon; color: string }[] = [
    { label: "Components", value: experience.componentCount, icon: Box, color: "#3b82f6" },
    { label: "Tasks", value: experience.taskCount, icon: ClipboardCheck, color: "#a78bfa" },
    { label: "Updates", value: experience.updateCount, icon: Rocket, color: "#22d3ee" },
    { label: "Tags", value: experience.tagCount, icon: Tag, color: "#c084fc" },
  ];

  const classNames = ["exp-card", `exp-card--${view}`];
  if (isActive) classNames.push("active");
  if (isMenuOpen) classNames.push("menu-open");

  return (
    <article className={classNames.join(" ")}>
      <div className="exp-card-top">
        {/* Keyed on the URL so a new image gets a fresh load attempt after an edit */}
        <ExperienceThumbnail key={experience.imageUrl ?? ""} imageUrl={experience.imageUrl} />

        <div className="exp-card-heading">
          <div className="exp-card-title-row">
            {/* The title link stretches over the whole card (see ::after in the CSS),
                so the card is clickable without nesting the menu inside a link. */}
            <Link
              to={`/experiences/${experience.id}/dashboard`}
              className="exp-card-title"
              title={experience.title}
              onClick={() => onOpen(experience)}
            >
              {experience.title}
            </Link>

            {isActive && (
              <span className="exp-badge exp-badge-current">
                <CircleCheck size={13} />
                Current
              </span>
            )}

            <ExperienceCardMenu
              title={experience.title}
              isOpen={isMenuOpen}
              setIsOpen={setIsMenuOpen}
              onEdit={() => onEdit(experience)}
              onDelete={() => onDelete(experience)}
            />
          </div>

          <p className="exp-card-description">
            {experience.description?.trim() || (
              <span className="exp-card-description-empty">No description</span>
            )}
          </p>
        </div>
      </div>

      <div className="exp-card-meta">
        <span className="exp-status-pill" style={statusStyle}>
          {experience.status === "PLANNED" ? (
            <Clock size={13} aria-hidden="true" />
          ) : (
            <span className="exp-status-dot" aria-hidden="true" />
          )}
          {status.label}
        </span>
        <span className="exp-card-meta-divider" aria-hidden="true" />
        <span className="exp-card-version">{formatVersion(experience.currentVersion)}</span>
        <span className="exp-card-updated">
          <span className="exp-card-updated-label">Last Updated</span>
          <time dateTime={experience.lastUpdated}>{formatDate(experience.lastUpdated)}</time>
        </span>
      </div>

      <ul className="exp-card-stats">
        {stats.map(({ label, value, icon: Icon, color }) => (
          <li key={label} className="exp-card-stat">
            <span className="exp-card-stat-top">
              <Icon size={20} style={{ color }} aria-hidden="true" />
              <span className="exp-card-stat-value">{value}</span>
            </span>
            <span className="exp-card-stat-label">{label}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}

function ExperienceThumbnail({ imageUrl }: { imageUrl: string | null }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="exp-card-thumb">
      {imageUrl && !failed ? (
        <img src={imageUrl} alt="" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <div className="exp-card-thumb-fallback" aria-hidden="true">
          <Gamepad2 size={34} strokeWidth={1.5} />
        </div>
      )}
    </div>
  );
}

type ExperienceCardMenuProps = {
  title: string;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
};

function ExperienceCardMenu({
  title,
  isOpen,
  setIsOpen,
  onEdit,
  onDelete,
}: ExperienceCardMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    function handleOutsideClick(event: PointerEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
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
  }, [isOpen, setIsOpen]);

  function choose(action: () => void) {
    setIsOpen(false);
    action();
  }

  return (
    <div className="exp-card-menu" ref={menuRef}>
      <button
        type="button"
        className="exp-card-menu-button"
        aria-label={`Actions for ${title}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        <EllipsisVertical size={18} />
      </button>

      {isOpen && (
        <div className="exp-card-menu-list" role="menu">
          <button
            type="button"
            role="menuitem"
            className="exp-card-menu-item"
            onClick={() => choose(onEdit)}
          >
            <Pencil size={15} />
            Edit
          </button>
          <button
            type="button"
            role="menuitem"
            className="exp-card-menu-item danger"
            onClick={() => choose(onDelete)}
          >
            <Trash2 size={15} />
            Delete
          </button>
        </div>
      )}
    </div>
  );
}

export default ExperienceCard;
