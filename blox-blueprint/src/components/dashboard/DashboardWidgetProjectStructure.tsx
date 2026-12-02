import { useState } from "react";
import { ChevronDown, ChevronRight, FolderOpen, Layers } from "lucide-react";
import type { ComponentType } from "../../types/experienceTypes";
import { resolveComponentIcon } from "../../utils/resolveComponentIcon";
import { componentTypeLabel } from "../../utils/componentTypeLabel";
import { NavLink } from "react-router-dom";

type DashboardProjectStructureProps = {
  title: string;
  componentCounts: ComponentType[] | null;
  loading: boolean;
};

function DashboardWidgetProjectStructure({
  title,
  componentCounts,
  loading,
}: DashboardProjectStructureProps) {
  const [expanded, setExpanded] = useState<boolean>(true);

  return (
    <div className="dcw-project-structure dash-widget">
      <div className="dash-widget-title">
        <span>Project Structure</span>
      </div>
      <div className="dcw-ps-tree">
        <button
          type="button"
          className="dcw-ps-root"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <ChevronDown
            size={16}
            className={`dcw-ps-root-chevron${expanded ? "" : " collapsed"}`}
          />
          <FolderOpen size={18} className="dcw-ps-root-icon" />
          <span className="dcw-ps-root-title">{title}</span>
        </button>
        {expanded && (
          <div className="dcw-ps-component-section">
            {loading ? (
              <span className="dash-empty-text dcw-ps-cs-empty">Loading…</span>
            ) : !componentCounts || componentCounts.length === 0 ? (
              <span className="dash-empty-text dcw-ps-cs-empty">
                No components yet
              </span>
            ) : (
              componentCounts.map(({ type, count }) => {
                const icon = resolveComponentIcon(type);

                return (
                  <NavLink
                    to={`../components?type=${encodeURIComponent(type)}`}
                    className="dcw-ps-cs-component"
                    key={type}
                  >
                    <span className="dcw-ps-cs-branch" />
                    {icon.kind === "image" ? (
                      <img
                        src={icon.src}
                        alt=""
                        className="dcw-ps-cs-component-icon"
                      />
                    ) : (
                      <icon.Icon
                        size={18}
                        className="dcw-ps-cs-component-icon"
                      />
                    )}
                    <span className="dcw-ps-cs-component-label">
                      {componentTypeLabel(type)}
                    </span>
                    <span className="dcw-ps-cs-component-count">{count}</span>
                  </NavLink>
                );
              })
            )}
          </div>
        )}
      </div>
      <NavLink to="../components" className="dcw-ps-view-components-section">
        <Layers size={22} strokeWidth={2} />
        <span>View All Components</span>
        <ChevronRight size={20} strokeWidth={2} className="dcw-ps-vc-chevron" />
      </NavLink>
    </div>
  );
}

export default DashboardWidgetProjectStructure;
