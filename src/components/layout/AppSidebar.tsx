import React, { useCallback, useEffect, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  ClipboardCheck,
  ClipboardList,
  Cpu,
  LayoutDashboard,
  Menu,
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
import type { UserRole } from "@/types";

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
  badgeCount?: number;
}

const CLOSE_DELAY_MS = 400;

export function AppSidebar() {
  const { user } = useAuth();
  const { breakdowns, tasks, handovers } = useData();
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const closeTimerRef = useRef<number | null>(null);
  const sidebarRef = useRef<HTMLElement>(null);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const openDesktopSidebar = useCallback(() => {
    clearCloseTimer();
    setDesktopOpen(true);
  }, [clearCloseTimer]);

  const scheduleCloseDesktopSidebar = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setDesktopOpen(false);
      closeTimerRef.current = null;
    }, CLOSE_DELAY_MS);
  }, [clearCloseTimer]);

  useEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const noHover = window.matchMedia("(hover: none)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setIsTouchDevice(coarse || noHover);
    setPrefersReducedMotion(reduced);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        clearCloseTimer();
        setDesktopOpen(false);
        setMobileOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearCloseTimer();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [clearCloseTimer]);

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
      label: "Dashboard",
      to: "/",
      icon: LayoutDashboard,
      roles: ["main_employee", "supervisor", "operator", "technician"],
    },
    {
      label: "Machines",
      to: "/machines",
      icon: Cpu,
      roles: ["main_employee", "supervisor", "operator", "technician"],
    },
    {
      label: "Breakdowns",
      to: "/breakdowns",
      icon: AlertTriangle,
      roles: ["main_employee", "supervisor", "operator", "technician"],
      badgeCount: openBreakdownsCount,
    },
    {
      label: "Repair Tasks",
      to: "/maintenance",
      icon: Wrench,
      roles: ["main_employee", "supervisor", "technician"],
      badgeCount: activeTasksCount,
    },
    {
      label: "Daily Inspections",
      to: "/inspections",
      icon: ClipboardList,
      roles: ["main_employee", "supervisor", "operator", "technician"],
    },
    {
      label: "Predictive AI",
      to: "/predictive",
      icon: Activity,
      roles: ["main_employee", "supervisor", "technician"],
    },
    {
      label: "Next Shift Update",
      to: "/handover",
      icon: Repeat,
      roles: ["main_employee", "supervisor", "operator", "technician"],
      badgeCount: openHandoversCount,
    },
    {
      label: "Reports",
      to: "/analytics",
      icon: BarChart3,
      roles: ["main_employee", "supervisor"],
    },
    {
      label: "Team",
      to: "/team",
      icon: Users,
      roles: ["main_employee"],
    },
    {
      label: "Settings",
      to: "/settings",
      icon: Settings,
      roles: ["main_employee", "supervisor"],
    },
  ];

  const visibleItems = navItems.filter((item) =>
    item.roles.includes(user.role)
  );

  const renderLinks = (isMobile = false) => (
    <nav className="flex flex-col gap-1 px-2.5" aria-label="Primary navigation">
      {visibleItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            onClick={() => isMobile && setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                "group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-[#EFF6FF] text-[#1D4ED8] shadow-[inset_3px_0_0_0_#2563EB]"
                  : "text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#1E293B]"
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-colors",
                    isActive
                      ? "text-[#2563EB]"
                      : "text-[#64748B] group-hover:text-[#1E293B]"
                  )}
                />
                <span className="flex-1 truncate">{item.label}</span>
                {item.badgeCount !== undefined && item.badgeCount > 0 && (
                  <span
                    className={cn(
                      "ml-auto inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
                      isActive
                        ? "bg-[#DBEAFE] text-[#1D4ED8]"
                        : "bg-[#F1F5F9] text-[#475569]"
                    )}
                  >
                    {item.badgeCount}
                  </span>
                )}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Desktop Left-Edge Invisible Hover Activation Zone */}
      {!isTouchDevice && !desktopOpen && (
        <div
          aria-hidden="true"
          onMouseEnter={openDesktopSidebar}
          onMouseMove={openDesktopSidebar}
          onMouseLeave={scheduleCloseDesktopSidebar}
          className="fixed bottom-0 left-0 top-0 z-30 hidden w-5 md:block"
        />
      )}

      {/* Keyboard & Touch Fallback Trigger on Desktop Left Edge */}
      <button
        type="button"
        onClick={() => (desktopOpen ? setDesktopOpen(false) : openDesktopSidebar())}
        aria-label={desktopOpen ? "Close navigation sidebar" : "Open navigation sidebar"}
        aria-expanded={desktopOpen}
        className={cn(
          "fixed left-3 top-4 z-30 hidden items-center justify-center rounded-lg border border-[#E2E8F0] bg-white p-2 text-[#64748B] shadow-xs transition-colors hover:bg-[#F8FAFC] hover:text-[#1E293B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]",
          isTouchDevice
            ? "md:flex"
            : "md:sr-only md:focus:not-sr-only md:focus:flex"
        )}
      >
        <Menu className="h-4 w-4" />
      </button>

      {/* Desktop Left-Side Auto-Open/Close Sidebar */}
      <motion.aside
        ref={sidebarRef}
        initial={false}
        animate={{ x: desktopOpen ? 0 : "-100%" }}
        transition={{
          duration: prefersReducedMotion ? 0 : desktopOpen ? 0.5 : 0.4,
          ease: desktopOpen ? [0.16, 1, 0.3, 1] : [0.4, 0, 0.2, 1],
        }}
        onMouseEnter={() => {
          if (!isTouchDevice) openDesktopSidebar();
        }}
        onMouseLeave={() => {
          if (!isTouchDevice) scheduleCloseDesktopSidebar();
        }}
        onFocusCapture={() => clearCloseTimer()}
        onBlurCapture={(e) => {
          if (
            !isTouchDevice &&
            sidebarRef.current &&
            !sidebarRef.current.contains(e.relatedTarget as Node | null)
          ) {
            scheduleCloseDesktopSidebar();
          }
        }}
        aria-hidden={!desktopOpen}
        className={cn(
          "fixed bottom-0 left-0 top-0 z-40 hidden h-screen w-[248px] flex-col border-r border-[#E2E8F0] bg-white text-[#1E293B] shadow-[8px_0_24px_-12px_rgba(15,23,42,0.12)] md:flex",
          !desktopOpen && "pointer-events-none"
        )}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center border-b border-[#E2E8F0] px-3.5">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-[#1E293B]">
                ShiftGuard
              </p>
              <p className="truncate text-[11px] text-[#64748B]">
                Machine Downtime
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 overflow-y-auto py-4">{renderLinks(false)}</div>

        {/* Bottom Shift Indicator */}
        <div className="border-t border-[#E2E8F0] p-3">
          <div className="flex items-center gap-2 rounded-lg bg-[#F8FAFC] px-2.5 py-2">
            <ClipboardCheck className="h-4 w-4 shrink-0 text-[#2563EB]" />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[#1E293B]">
                Factory Floor
              </p>
              <p className="truncate text-[11px] text-[#64748B]">
                {user.shift.split(" ")[0]} {user.shift.split(" ")[1]}
              </p>
            </div>
          </div>
        </div>
      </motion.aside>

      {/* Mobile Top Bar & Tap Drawer (Left Slide-In) */}
      <div className="flex h-14 items-center justify-between border-b border-[#E2E8F0] bg-white px-4 text-[#1E293B] md:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#1E293B]"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold text-[#1E293B]">ShiftGuard</span>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#0F172A]/40 backdrop-blur-[2px] md:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.24, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-72 flex-col bg-white text-[#1E293B] shadow-xl"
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
                  className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#1E293B]"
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
