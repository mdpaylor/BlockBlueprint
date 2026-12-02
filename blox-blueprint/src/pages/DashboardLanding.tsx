import { FolderOpen } from "lucide-react";
import "../css/main/Dashboard.css";

// Shown at /dashboard before an experience is active. MainLayout redirects to
// /experiences/:id/dashboard as soon as one is, so users with projects only
// see this briefly.
function DashboardLanding() {
  return (
    <div className="dash dash-bg dash-landing">
      <div className="dash-bg-grid" aria-hidden="true" />
      <div className="dash-widget dash-landing-card">
        <FolderOpen size={36} strokeWidth={1.5} />
        <span className="dash-landing-title">No project selected</span>
        <span className="dash-empty-text">
          Choose a project from the dropdown above to see its dashboard.
        </span>
      </div>
    </div>
  );
}

export default DashboardLanding;
