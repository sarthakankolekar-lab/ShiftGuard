import React, { useState } from "react";
import { NavLink } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  BarChart3,
  ClipboardCheck,
  Cpu,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Repeat,
  Settings,
  ShieldCheck,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { UserRole } from "@/types";

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
  badgeCount?: number;
}

export function AppSidebar() {
  const { user } = useAuth();
  const { breakdowns, tasks, handovers } = useData();
  const [expanded, setExpanded] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;

  const openBreakdownsCount = breakdowns.filter(
    (b) => b.status !== "resolved"
  ).length;
  const activeTasksCount = tasks.filter(
    (t) =>
      t.status !== "completed" &&
      (user.role !== "technician" || t.assignedToUid === user.uid)
  ).length;
  const openHandoversCount = handovers.filter(
    (h) => h.status === "open"
  ).length;

  const navItems: NavItem[] = [
    {
      label: "Overview",
      to: "/",
      icon: LayoutDashboard,
      roles: ["supervisor", "operator", "technician"],
    },
    {
      label: "Machines",
      to: "/machines",
      icon: Cpu,
      roles: ["supervisor", "operator", "technician"],
    },
    {
      label: "Breakdowns",
      to: "/breakdowns",
      icon: AlertTriangle,
      roles: ["supervisor", "operator", "technician"],
      badgeCount: openBreakdownsCount,
    },
    {
      label: "Maintenance",
      to: "/maintenance",
      icon: Wrench,
      roles: ["supervisor", "technician"],
      badgeCount: activeTasksCount,
    },
    {
      label: "Shift Handover",
      to: "/handover",
      icon: Repeat,
      roles: ["supervisor", "operator", "technician"],
      badgeCount: openHandoversCount,
    },
    {
      label: "Analytics",
      to: "/analytics",
      icon: BarChart3,
      roles: ["supervisor"],
    },
    {
      label: "Team & Invitations",
      to: "/team",
      icon: Users,
      roles: ["supervisor"],
    },
    {
      label: "Settings",
      to: "/settings",
      icon: Settings,
      roles: ["supervisor"],
    },
  ];

  const visibleItems = navItems.filter((item) =>
    item.roles.includes(user.role)
  );

  const renderLinks = (isMobile = false) => (
    <TooltipProvider delayDuration={150}>
      <nav className="flex flex-col gap-1 px-2.5" aria-label="Primary navigation">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const linkNode = (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              onClick={() => isMobile && setMobileOpen(false)}
              className={({ isActive }) =>
                cn(
                  "group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-[#EFF6FF] text-[#2563EB]"
                    : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#1E293B]",
                  !expanded && !isMobile && "justify-center px-0"
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {(expanded || isMobile) && (
                <span className="flex-1 truncate">{item.label}</span>
              )}
              {(expanded || isMobile) &&
                item.badgeCount !== undefined &&
                item.badgeCount > 0 && (
                  <span className="ml-auto inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F1F5F9] px-1.5 text-[11px] font-semibold text-[#334155] tabular-nums">
                    {item.badgeCount}
                  </span>
                )}
            </NavLink>
          );

          if (!expanded && !isMobile) {
            return (
              <Tooltip key={item.to}>
                <TooltipTrigger asChild>{linkNode}</TooltipTrigger>
                <TooltipContent side="right">
                  {item.label}
                  {item.badgeCount ? ` (${item.badgeCount})` : ""}
                </TooltipContent>
              </Tooltip>
            );
          }

          return linkNode;
        })}
      </nav>
    </TooltipProvider>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: expanded ? 248 : 68 }}
        transition={{ duration: 0.18, ease: "easeInOut" }}
        className="hidden h-screen shrink-0 flex-col border-r border-[#E2E8F0] bg-white md:flex"
      >
        {/* Brand Header */}
        <div
          className={cn(
            "flex h-16 items-center border-b border-[#E2E8F0] px-3.5",
            expanded ? "justify-between" : "justify-center"
          )}
        >
          {expanded ? (
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-white">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight text-[#1E293B]">
                  ShiftGuard
                </p>
                <p className="truncate text-[11px] text-[#64748B]">
                  Downtime Intelligence
                </p>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              aria-label="Expand sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white"
            >
              <ShieldCheck className="h-4 w-4" />
            </button>
          )}

          {expanded && (
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label="Collapse sidebar"
              className="rounded-md p-1.5 text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#1E293B]"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <div className="flex-1 overflow-y-auto py-4">{renderLinks(false)}</div>

        {/* Bottom Toggle when collapsed or Factory Indicator when expanded */}
        <div className="border-t border-[#E2E8F0] p-3">
          {expanded ? (
            <div className="flex items-center gap-2 rounded-lg bg-[#F8FAFC] px-2.5 py-2">
              <ClipboardCheck className="h-4 w-4 shrink-0 text-[#2563EB]" />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#1E293B]">
                  Single-Plant Workspace
                </p>
                <p className="truncate text-[11px] text-[#64748B]">
                  {user.shift.split(" ")[0]} {user.shift.split(" ")[1]}
                </p>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              aria-label="Expand sidebar"
              className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#1E293B]"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}
        </div>
      </motion.aside>

      {/* Mobile Top Bar & Drawer */}
      <div className="flex h-14 items-center justify-between border-b border-[#E2E8F0] bg-white px-4 md:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold text-[#1E293B]">ShiftGuard</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open menu"
          className="rounded-lg p-2 text-[#475569] hover:bg-[#F1F5F9]"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#0F172A]/40 md:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-72 flex-col bg-white shadow-xl"
            >
              <div className="flex h-14 items-center justify-between border-b border-[#E2E8F0] px-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <span className="text-sm font-bold text-[#1E293B]">
                    ShiftGuard
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto py-4">
                {renderLinks(true)}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
