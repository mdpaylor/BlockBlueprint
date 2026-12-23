import { ChevronRight, CloudOff, FolderOpen, LoaderCircle } from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import { useExperience } from "../context/ExperienceContext";
import "../css/main/Dashboard.css";

// Shown at /dashboard (where login lands). Once an experience is active it
// redirects to that experience's dashboard; until then it shows whether the
// project list is still loading, failed to load, or is empty.
function DashboardLanding() {
  const { activeExperience, experiencesStatus, reloadExperiences } = useExperience();

  if (activeExperience) {
    return (
      <Navigate replace to={`/experiences/${activeExperience.id}/dashboard`} />
    );
  }

  let card;
  if (experiencesStatus === "error") {
    card = (
      <>
        <CloudOff size={36} strokeWidth={1.5} />
        <span className="dash-landing-title">Couldn't load your projects</span>
        <span className="dash-empty-text">
          Check that the server is running, then try again.
        </span>
        <button
          type="button"
          className="dash-link dash-landing-link dash-landing-retry"
          onClick={reloadExperiences}
        >
          Retry
        </button>
      </>
    );
  } else if (experiencesStatus === "loaded") {
    card = (
      <>
        <FolderOpen size={36} strokeWidth={1.5} />
        <span className="dash-landing-title">No experiences yet</span>
        <span className="dash-empty-text">
          Create your first experience to see its dashboard here.
        </span>
        <Link to="/experiences" className="dash-link dash-landing-link">
          Go to Experiences
          <ChevronRight size={16} />
        </Link>
      </>
    );
  } else {
    card = (
      <>
        <LoaderCircle size={36} strokeWidth={1.5} className="dash-landing-spinner" />
        <span className="dash-landing-title">Loading your projects…</span>
      </>
    );
  }

  return (
    <div className="dash page-bg dash-landing">
      <div className="page-bg-grid" aria-hidden="true" />
      <div className="dash-widget dash-landing-card" aria-live="polite">
        {card}
      </div>
    </div>
  );
}

export default DashboardLanding;
