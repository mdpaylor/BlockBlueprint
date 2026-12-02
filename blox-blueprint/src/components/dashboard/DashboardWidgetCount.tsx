import { type LucideIcon } from "lucide-react";
import { NavLink } from "react-router-dom";

type DashboardWidgetProps = {
  icon: LucideIcon;
  color: string;
  title: string;
  // null while the dashboard data is loading
  count: number | null;
  to: string;
};

function DashboardWidgetCount({
  icon: Icon,
  color,
  title,
  count,
  to,
}: DashboardWidgetProps) {
  return (
    <NavLink to={to} className="dash-top-count-widget dash-widget">
      <div
        className="dash-top-count-widget-icon"
        style={{ backgroundColor: `${color}28` }}
      >
        <Icon size={30} strokeWidth={2} color={color} />
      </div>
      <div className="dash-top-count-widget-text">
        {title}
        <span>{count ?? "–"}</span>
      </div>
    </NavLink>
  );
}

export default DashboardWidgetCount;
