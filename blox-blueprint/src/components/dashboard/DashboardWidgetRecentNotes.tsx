import { ChevronRight, FileText, Plus } from "lucide-react";
import { NavLink } from "react-router-dom";
import type { NoteBrief } from "../../types/experienceTypes";
import { formatRelativeDay } from "../../utils/formatDate";

type DashboardRecentNotesProps = {
  notes: NoteBrief[] | undefined;
  loading: boolean;
};

function DashboardWidgetRecentNotes({
  notes,
  loading,
}: DashboardRecentNotesProps) {
  return (
    <div className="dcw-recent-notes dash-widget">
      <div className="dash-widget-title">
        <span>Recent Notes</span>
      </div>
      <div className="dcw-rn-list">
        {loading ? (
          <span className="dash-empty-text">Loading…</span>
        ) : notes && notes.length > 0 ? (
          notes.map(({ id, title, updatedAt }) => (
            <NavLink to={`../notes/${id}`} className="dcw-rn-note" key={id}>
              <FileText size={18} className="dcw-rn-note-icon" />
              <span className="dcw-rn-note-title">{title}</span>
              <span className="dcw-rn-note-date">
                {formatRelativeDay(updatedAt)}
              </span>
            </NavLink>
          ))
        ) : (
          <span className="dash-empty-text">No notes yet</span>
        )}
      </div>
      <div className="dash-widget-footer">
        <NavLink to="../notes/new" className="dash-footer-action">
          <Plus size={18} />
          <span>New Note</span>
        </NavLink>
        <NavLink to="../notes" className="dash-footer-view-all">
          <span>View All</span>
          <ChevronRight size={20} strokeWidth={2} />
        </NavLink>
      </div>
    </div>
  );
}

export default DashboardWidgetRecentNotes;
