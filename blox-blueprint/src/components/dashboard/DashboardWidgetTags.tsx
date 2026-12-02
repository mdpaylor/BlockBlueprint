import { Plus } from "lucide-react";
import { NavLink } from "react-router-dom";
import type { TagBrief } from "../../types/experienceTypes";

type DashboardTagsProps = {
  tags: TagBrief[] | undefined;
  loading: boolean;
};

function DashboardWidgetTags({ tags, loading }: DashboardTagsProps) {
  return (
    <div className="dcw-tags dash-widget">
      <div className="dash-widget-title">
        <span>Tags</span>
        <NavLink to="../tags/new" className="dash-link">
          <Plus size={16} />
          Add Tag
        </NavLink>
      </div>
      <div className="dcw-tags-list">
        {loading ? (
          <span className="dash-empty-text">Loading…</span>
        ) : tags && tags.length > 0 ? (
          tags.map(({ id, title, color, useCount }) => (
            <NavLink
              to={`../tasks?tag=${id}`}
              className="dcw-tags-chip"
              key={id}
              style={{
                color,
                borderColor: color,
                backgroundColor: `${color}26`,
              }}
            >
              <span>{title}</span>
              <span className="dcw-tags-chip-count">{useCount}</span>
            </NavLink>
          ))
        ) : (
          <span className="dash-empty-text">No tags yet</span>
        )}
      </div>
    </div>
  );
}

export default DashboardWidgetTags;
