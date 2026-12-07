import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  ChevronRight,
  LogOut,
  Settings,
  User,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RoleBadge } from "@/components/shared/StatusBadge";
import { formatRelativeTime } from "@/lib/utils";

const ROUTE_META: Record<string, { title: string; breadcrumb: string }> = {
  "/": { title: "Factory Overview", breadcrumb: "Overview" },
  "/machines": { title: "Machine Registry", breadcrumb: "Machines" },
  "/breakdowns": { title: "Breakdown Reports", breadcrumb: "Breakdowns" },
  "/maintenance": { title: "Maintenance Tasks", breadcrumb: "Maintenance" },
  "/handover": { title: "Shift Handover", breadcrumb: "Shift Handover" },
  "/analytics": { title: "Downtime Analytics", breadcrumb: "Analytics" },
  "/team": { title: "Team & Invitations", breadcrumb: "Team & Invitations" },
  "/settings": { title: "Workspace Settings", breadcrumb: "Settings" },
};

export function AppHeader() {
  const { user, signOut, isDemoMode } = useAuth();
  const { breakdowns, handovers, settings } = useData();
  const location = useLocation();
  const navigate = useNavigate();

  if (!user) return null;

  const meta = ROUTE_META[location.pathname] ?? {
    title: "ShiftGuard",
    breadcrumb: "Workspace",
  };

  const unresolvedBreakdowns = breakdowns.filter((b) => b.status !== "resolved");
  const openHandovers = handovers.filter((h) => h.status === "open");
  const alertCount = unresolvedBreakdowns.length + openHandovers.length;

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-[#E2E8F0] bg-white px-4 sm:px-6">
      {/* Left: Breadcrumbs & Title */}
      <div className="min-w-0">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-xs text-[#64748B]"
        >
          <span className="truncate font-medium text-[#475569]">
            {settings.factoryCode}
          </span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
          <span className="truncate text-[#2563EB] font-medium">
            {meta.breadcrumb}
          </span>
        </nav>
        <h1 className="truncate text-lg font-semibold tracking-tight text-[#1E293B]">
          {meta.title}
        </h1>
      </div>

      {/* Right: Mode Pill, Notifications, Profile Dropdown */}
      <div className="flex items-center gap-2.5">
        {isDemoMode && (
          <Badge variant="warning" className="hidden sm:inline-flex">
            Local Demo Mode
          </Badge>
        )}

        {/* Notifications Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="relative h-9 w-9"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4 text-[#475569]" />
              {alertCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white tabular-nums">
                  {alertCount}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel className="flex items-center justify-between">
              <span>Active Plant Alerts</span>
              <span className="text-[11px] font-normal text-[#64748B]">
                {alertCount} open
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {alertCount === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-[#64748B]">
                All breakdowns resolved and handovers acknowledged.
              </div>
            ) : (
              <div className="max-h-72 overflow-y-auto">
                {unresolvedBreakdowns.slice(0, 4).map((b) => (
                  <DropdownMenuItem
                    key={b.id}
                    onClick={() => navigate("/breakdowns")}
                    className="flex flex-col items-start gap-0.5 py-2"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-[#1E293B]">
                        <AlertTriangle className="h-3.5 w-3.5 text-[#DC2626]" />
                        {b.machineCode} — {b.severity.toUpperCase()}
                      </span>
                      <span className="text-[11px] text-[#94A3B8]">
                        {formatRelativeTime(b.reportedAt)}
                      </span>
                    </div>
                    <p className="line-clamp-1 text-xs text-[#64748B]">
                      {b.title}
                    </p>
                  </DropdownMenuItem>
                ))}
                {openHandovers.slice(0, 2).map((h) => (
                  <DropdownMenuItem
                    key={h.id}
                    onClick={() => navigate("/handover")}
                    className="flex flex-col items-start gap-0.5 py-2"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#B45309]">
                        Unreviewed Shift Handover
                      </span>
                      <span className="text-[11px] text-[#94A3B8]">
                        {formatRelativeTime(h.submittedAt)}
                      </span>
                    </div>
                    <p className="line-clamp-1 text-xs text-[#64748B]">
                      {h.shiftName} by {h.submittedByName}
                    </p>
                  </DropdownMenuItem>
                ))}
              </div>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Profile Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-2.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-left transition-colors hover:bg-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2563EB] text-xs font-semibold text-white">
                {user.avatarInitials}
              </div>
              <div className="hidden text-left sm:block">
                <p className="text-xs font-semibold leading-tight text-[#1E293B]">
                  {user.name}
                </p>
                <p className="text-[11px] leading-tight text-[#64748B] capitalize">
                  {user.role}
                </p>
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <div className="px-2.5 py-2">
              <p className="text-sm font-semibold text-[#1E293B]">{user.name}</p>
              <p className="text-xs text-[#64748B]">{user.email}</p>
              <div className="mt-2 flex items-center gap-2">
                <RoleBadge role={user.role} />
              </div>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/" className="flex items-center gap-2">
                <User className="h-4 w-4 text-[#64748B]" />
                My Role Dashboard
              </Link>
            </DropdownMenuItem>
            {user.role === "supervisor" && (
              <DropdownMenuItem asChild>
                <Link to="/settings" className="flex items-center gap-2">
                  <Settings className="h-4 w-4 text-[#64748B]" />
                  Workspace Settings
                </Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => void signOut()}
              className="text-[#DC2626] focus:bg-[#FEF2F2] focus:text-[#DC2626]"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
