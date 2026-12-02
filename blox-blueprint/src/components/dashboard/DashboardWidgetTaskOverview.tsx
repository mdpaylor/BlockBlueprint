import { useState } from "react";
import type { TaskBrief, TaskStatus } from "../../types/experienceTypes";
import { ChevronRight, Clock, Plus } from "lucide-react";
import { NavLink } from "react-router-dom";

type DashboardTaskOverviewProps = {
  taskBriefs: TaskBrief[] | undefined;
  loading: boolean;
};

type TaskFilter = {
  label: string;
  statuses: TaskStatus[];
};

const FILTERS: TaskFilter[] = [
  {
    label: "All",
    statuses: ["IN_PROGRESS", "BLOCKED", "TODO", "BACKLOG", "COMPLETED"],
  },
  { label: "To Do", statuses: ["TODO", "BACKLOG"] },
  { label: "In Progress", statuses: ["IN_PROGRESS", "BLOCKED"] },
  { label: "Done", statuses: ["COMPLETED"] },
];

const MAX_VISIBLE_TASKS = 7;

// Unfinished work first, then by progress.
function compareTasks(a: TaskBrief, b: TaskBrief): number {
  const aDone = a.status === "COMPLETED";
  const bDone = b.status === "COMPLETED";
  if (aDone !== bDone) return aDone ? 1 : -1;
  return b.percentageComplete - a.percentageComplete;
}

function DashboardWidgetTaskOverview({
  taskBriefs,
  loading,
}: DashboardTaskOverviewProps) {
  const [activeFilter, setActiveFilter] = useState<TaskFilter>(FILTERS[0]);

  const visibleTasks = (taskBriefs ?? [])
    .filter((task) => activeFilter.statuses.includes(task.status))
    .sort(compareTasks)
    .slice(0, MAX_VISIBLE_TASKS);

  return (
    <div className="dcw-task-widget dash-widget">
      <div className="dash-widget-title">
        <span>Tasks Overview</span>
      </div>
      <div className="dcw-tw-c-progress-filters">
        {FILTERS.map((filter) => (
          <button
            type="button"
            key={filter.label}
            className={`dcw-tw-c-pf-filter${activeFilter === filter ? " active" : ""}`}
            aria-pressed={activeFilter === filter}
            onClick={() => setActiveFilter(filter)}
          >
            {filter.label}
          </button>
        ))}
      </div>
      <div className="dcw-tw-content">
        <div className="dcw-tw-c-titles dcw-tw-c-columns">
          <span>Task</span>
          <span>Progress</span>
        </div>
        <div className="dcw-tw-c-tasks">
          {loading ? (
            <span className="dash-empty-text dcw-tw-c-empty">Loading…</span>
          ) : visibleTasks.length === 0 ? (
            <span className="dash-empty-text dcw-tw-c-empty">
              No tasks to show
            </span>
          ) : (
            visibleTasks.map(({ id, title, priority, percentageComplete }) => {
              const priorityColor =
                priority === "HIGH"
                  ? "#FF0000"
                  : priority === "MEDIUM"
                    ? "#FFFF00"
                    : "#0000FF";

              return (
                <NavLink
                  to={`../tasks/${id}`}
                  className="dcw-tw-c-t-task dcw-tw-c-columns"
                  key={id}
                >
                  <div className="dcw-tw-c-t-t-title-section">
                    <div className="dcw-tw-c-t-t-ts-status-icon">
                      <Clock color={priorityColor} size={18} />
                    </div>
                    <div className="dcw-tw-c-t-t-ts-text-priority">
                      <span className="dcw-tw-c-t-t-ts-tp-title">{title}</span>
                      <span
                        className="dcw-tw-c-t-t-ts-tp-priority"
                        style={{
                          color: priorityColor,
                          borderColor: priorityColor,
                          backgroundColor: `${priorityColor}26`,
                        }}
                      >
                        {priority.charAt(0) + priority.slice(1).toLowerCase()}
                      </span>
                    </div>
                  </div>
                  <div className="dcw-tw-c-t-t-progress">
                    <div className="dcw-tw-c-t-t-p-bar">
                      <div
                        className="dcw-tw-c-t-t-p-b-completed"
                        style={{ width: `${percentageComplete}%` }}
                      ></div>
                    </div>
                    <span className="dcw-tw-c-t-t-p-percentage">
                      {percentageComplete}%
                    </span>
                  </div>
                </NavLink>
              );
            })
          )}
        </div>
      </div>
      <div className="dash-widget-footer">
        <NavLink to="../tasks/new" className="dash-footer-action">
          <Plus size={18} />
          <span>New Task</span>
        </NavLink>
        <NavLink to="../tasks" className="dash-footer-view-all">
          <span>View All</span>
          <ChevronRight size={20} strokeWidth={2} />
        </NavLink>
      </div>
    </div>
  );
}

export default DashboardWidgetTaskOverview;
