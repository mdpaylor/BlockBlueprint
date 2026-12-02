import { useEffect, useState } from "react";
import { Box, ClipboardCheck, Rocket, Tag } from "lucide-react";
import type { ExperienceDataDto } from "../types/experienceTypes";
import { getSingleExperienceDashboard } from "../services/experienceApi";
import DashboardWidgetCount from "../components/dashboard/DashboardWidgetCount";
import "../css/main/Dashboard.css";
import DashboardWidgetProjectStructure from "../components/dashboard/DashboardWidgetProjectStructure";
import DashboardWidgetTaskOverview from "../components/dashboard/DashboardWidgetTaskOverview";
import useGetActiveExperience from "../hooks/useGetActiveExperience";
import DashboardWidgetUpcomingUpdate from "../components/dashboard/DashboardWidgetUpcomingUpdate";
import DashboardWidgetRecentNotes from "../components/dashboard/DashboardWidgetRecentNotes";
import DashboardWidgetTags from "../components/dashboard/DashboardWidgetTags";

async function fetchDashboardData(
  experienceId: number,
): Promise<ExperienceDataDto | null> {
  try {
    const response = await getSingleExperienceDashboard(experienceId);
    const responseText = await response.text();

    let data: ExperienceDataDto | null = null;
    if (responseText) {
      try {
        data = JSON.parse(responseText) as ExperienceDataDto;
      } catch {
        console.error(
          "Server returned invalid json for experience dashboard fetch",
        );
      }
    }

    if (!response.ok) {
      console.error(
        "Experience dashboard fetch failed",
        response.status,
        response.statusText,
      );
      return null;
    }

    if (data) return data;
  } catch (e) {
    console.error("Error fetching experience dashboard", e);
  }

  return null;
}

function Dashboard() {
  const activeExperience = useGetActiveExperience();
  // The result is tagged with the experience it was fetched for, so switching
  // experiences shows the loading state instead of the previous project's data.
  const [result, setResult] = useState<{
    experienceId: number;
    data: ExperienceDataDto | null;
  } | null>(null);

  useEffect(() => {
    if (!activeExperience) return;

    // Ignore a response that arrives after the user switched experiences.
    let ignore = false;
    const experienceId = activeExperience.id;

    fetchDashboardData(experienceId).then((data) => {
      if (!ignore) setResult({ experienceId, data });
    });

    return () => {
      ignore = true;
    };
  }, [activeExperience]);

  const isLoading =
    !activeExperience || result?.experienceId !== activeExperience.id;
  const experienceInfo = isLoading ? null : (result?.data ?? null);

  const countOrNull = (count: number | undefined) =>
    isLoading ? null : (count ?? 0);

  return (
    <div className="dash dash-bg">
      <div className="dash-bg-grid" aria-hidden="true" />
      <div className="dash-top-widgets">
        <DashboardWidgetCount
          icon={Box}
          color="#2563eb"
          title="Total Components"
          count={countOrNull(experienceInfo?.componentCount)}
          to="../components"
        />
        <DashboardWidgetCount
          icon={ClipboardCheck}
          color="#8b5cf6"
          title="Tasks In Progress"
          count={countOrNull(experienceInfo?.tasksInProgressCount)}
          to="../tasks?status=IN_PROGRESS"
        />
        <DashboardWidgetCount
          icon={Rocket}
          color="#22d3ee"
          title="Planned Updates"
          count={countOrNull(experienceInfo?.plannedUpdatesCount)}
          to="../updates"
        />
        <DashboardWidgetCount
          icon={Tag}
          color="#2563eb"
          title="Active Tags"
          count={countOrNull(experienceInfo?.usedTagCount)}
          to="../tags"
        />
      </div>

      <div className="dash-center-widgets">
        <DashboardWidgetProjectStructure
          title={experienceInfo?.title ?? activeExperience?.title ?? ""}
          componentCounts={experienceInfo?.componentTypeCounts ?? null}
          loading={isLoading}
        />
        <DashboardWidgetTaskOverview
          taskBriefs={experienceInfo?.tasks}
          loading={isLoading}
        />

        <div className="dcw-right-column">
          <DashboardWidgetUpcomingUpdate
            nextUpdate={experienceInfo?.nextUpdate ?? null}
            loading={isLoading}
          />
          <DashboardWidgetRecentNotes
            notes={experienceInfo?.recentNotes}
            loading={isLoading}
          />
        </div>
      </div>

      <DashboardWidgetTags tags={experienceInfo?.topTags} loading={isLoading} />
    </div>
  );
}

export default Dashboard;
