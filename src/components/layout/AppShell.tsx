import { Outlet } from "react-router-dom";
import { AppSidebar } from "./AppSidebar";
import { AppHeader } from "./AppHeader";
import { BackendStatusBanner } from "@/components/shared/BackendStatusBanner";

export function AppShell() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F1F3F6] text-[#1E293B] md:h-screen md:overflow-hidden">
      <AppSidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <AppHeader />
        <main
          id="sg-main-scroll"
          className="flex-1 overflow-y-auto p-4 sm:p-6"
        >
          <div className="mx-auto max-w-7xl space-y-6">
            <BackendStatusBanner />
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
