import { Outlet } from "react-router-dom";
import "../css/main/MainLayout.css";
import "../css/main/Page.css";
import MainSidebar from "../components/main/MainSidebar";
import MainNavbar from "../components/main/MainNavbar";

function MainLayout() {
  return (
    <div className="main-layout">
      <MainNavbar />

      <div className="main-main">
        <MainSidebar />

        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default MainLayout;
