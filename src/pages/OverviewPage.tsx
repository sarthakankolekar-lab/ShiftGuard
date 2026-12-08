import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  Plus,
  Repeat,
  Wrench,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard } from "@/components/shared/KpiCard";
import { AnimatedContent } from "@/components/ui/animated-content";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { ActivityTimeline } from "@/components/shared/ActivityTimeline";
import {
  BreakdownStatusBadge,
  MachineStatusBadge,
  PriorityBadge,
  SeverityBadge,
  TaskStatusBadge,
} from "@/components/shared/StatusBadge";
import { formatDurationMinutes, formatRelativeTime } from "@/lib/utils";

const INTERACTIVE_ROW_CLASS =
  "cursor-pointer rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#93C5FD] hover:bg-[#F1F5F9] active:translate-y-0 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]";

export function OverviewPage() {
  const { user } = useAuth();
  const { machines, breakdowns, tasks, handovers, activities, settings, loading } = useData();
  const navigate = useNavigate();

  const stats = useMemo(() => {
    const runningMachines = machines.filter((m) => m.status === "running").length;
    const downMachines = machines.filter((m) => m.status === "down").length;
    const openBreakdowns = breakdowns.filter((b) => b.status !== "resolved");
    const repeatFaults = breakdowns.filter((b) => b.isRepeatedFault);
    const activeTasks = tasks.filter((t) => t.status !== "completed");
    const myTasks = tasks.filter(
      (t) => bStatusActive(t.status) && t.assignedToUid === user?.uid
    );
    const totalDowntime30d = machines.reduce(
      (acc, m) => acc + m.totalDowntimeMins30d,
      0
    );
    return {
      runningMachines,
      downMachines,
      openBreakdowns,
      repeatFaults,
      activeTasks,
      myTasks,
      totalDowntime30d,
    };
  }, [machines, breakdowns, tasks, user?.uid]);

  if (!user) return null;

  if (loading && machines.length === 0 && breakdowns.length === 0) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-xl border border-[#E2E8F0] bg-white p-5"
            />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="h-72 animate-pulse rounded-xl border border-[#E2E8F0] bg-white lg:col-span-2" />
          <div className="h-72 animate-pulse rounded-xl border border-[#E2E8F0] bg-white" />
        </div>
      </div>
    );
  }

  // OPERATOR DASHBOARD
  if (user.role === "operator") {
    const myBreakdowns = breakdowns.filter(
      (b) => b.reportedByUid === user.uid || b.status !== "resolved"
    );

    return (
      <div className="space-y-6">
        <SpotlightCard
          theme="light"
          spotlightColor="#2563EB"
          intensity={0.15}
          spotlightSize={240}
          softness={0.7}
          shape="circle"
          borderGlow={0.6}
          proximity={80}
          smoothing={0.3}
          grain={0}
          ambient={false}
          flare
          className="p-5"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#64748B]">
                Operator · {user.department}
              </p>
              <h2 className="mt-1 text-lg font-semibold text-[#1E293B]">
                Hello, {user.name}
              </h2>
              <p className="text-sm text-[#64748B]">
                Report a machine breakdown right away or leave an update for the next shift.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button onClick={() => navigate("/breakdowns?new=1")}>
                <Plus className="h-4 w-4" />
                Report Breakdown
              </Button>
              <Button variant="outline" onClick={() => navigate("/handover?new=1")}>
                <Repeat className="h-4 w-4" />
                Add Shift Update
              </Button>
            </div>
          </div>
        </SpotlightCard>

        <AnimatedContent
          trigger="mount"
          stagger={0.09}
          distance={22}
          duration={0.58}
          className="grid gap-4 sm:grid-cols-3"
        >
          <KpiCard
            label="Working Machines"
            value={stats.runningMachines}
            suffix={` / ${machines.length}`}
            sublabel={`${stats.downMachines} stopped right now`}
            icon={Cpu}
            tone={stats.downMachines > 0 ? "warning" : "success"}
            onClick={() => navigate("/machines")}
          />
          <KpiCard
            label="Active Breakdowns"
            value={stats.openBreakdowns.length}
            sublabel="Open floor problems"
            icon={AlertTriangle}
            tone={stats.openBreakdowns.length > 0 ? "critical" : "success"}
            onClick={() => navigate("/breakdowns?status=active")}
          />
          <KpiCard
            label="Shift Updates Open"
            value={handovers.filter((h) => h.status === "open").length}
            sublabel="Waiting for supervisor review"
            icon={Repeat}
            onClick={() => navigate("/handover")}
          />
        </AnimatedContent>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Reported Breakdowns</CardTitle>
                <CardDescription>Live repair progress on floor issues</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate("/breakdowns")}>
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {myBreakdowns.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#64748B]">
                  No breakdowns recorded yet.
                </p>
              ) : (
                myBreakdowns.slice(0, 4).map((b) => (
                  <div
                    key={b.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate("/breakdowns?status=active")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        navigate("/breakdowns?status=active");
                      }
                    }}
                    className={`flex items-start justify-between gap-3 p-3.5 ${INTERACTIVE_ROW_CLASS}`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#2563EB]">
                          {b.machineCode}
                        </span>
                        <span className="text-xs text-[#64748B]">·</span>
                        <span className="text-xs text-[#64748B]">
                          {formatRelativeTime(b.reportedAt)}
                        </span>
                      </div>
                      <p className="truncate text-sm font-medium text-[#1E293B]">
                        {b.title}
                      </p>
                    </div>
                    <BreakdownStatusBadge status={b.status} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Machine Status</CardTitle>
                <CardDescription>Current state of floor equipment</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate("/machines")}>
                All machines <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {machines.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#64748B]">
                  No machines added yet.
                </p>
              ) : (
                machines.slice(0, 5).map((m) => (
                  <div
                    key={m.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate("/machines")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        navigate("/machines");
                      }
                    }}
                    className={`flex items-center justify-between px-3.5 py-2.5 ${INTERACTIVE_ROW_CLASS}`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#1E293B]">
                        {m.code} — {m.name}
                      </p>
                      <p className="text-xs text-[#64748B]">{m.line}</p>
                    </div>
                    <MachineStatusBadge status={m.status} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // TECHNICIAN DASHBOARD
  if (user.role === "technician") {
    const unresolvedHandovers = handovers.filter(
      (h) => h.status === "open" || h.unresolvedIssues.length > 0
    );

    return (
      <div className="space-y-6">
        <AnimatedContent
          trigger="mount"
          stagger={0.09}
          distance={22}
          duration={0.58}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <KpiCard
            label="My Repair Tasks"
            value={stats.myTasks.length}
            sublabel="Open jobs assigned to you"
            icon={Wrench}
            tone={stats.myTasks.length > 0 ? "default" : "success"}
            onClick={() => navigate("/maintenance?status=active")}
          />
          <KpiCard
            label="Active Breakdowns"
            value={stats.openBreakdowns.length}
            sublabel="Machines needing repair"
            icon={AlertTriangle}
            tone={stats.openBreakdowns.length > 0 ? "critical" : "success"}
            onClick={() => navigate("/breakdowns?status=active")}
          />
          <KpiCard
            label="Repeated Problems"
            value={stats.repeatFaults.length}
            sublabel={`Same machine ≥${settings.repeatFaultThreshold} times in ${settings.repeatFaultWindowDays}d`}
            icon={Repeat}
            tone="warning"
            onClick={() => navigate("/breakdowns?repeat=1")}
          />
          <KpiCard
            label="Problems Still Open"
            value={unresolvedHandovers.reduce(
              (acc, h) => acc + h.unresolvedIssues.length,
              0
            )}
            sublabel="Notes left by previous shift"
            icon={Clock}
            onClick={() => navigate("/handover")}
          />
        </AnimatedContent>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Your Repair Queue</CardTitle>
                <CardDescription>
                  Jobs assigned to {user.name}
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => navigate("/maintenance")}>
                Open all tasks
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {stats.myTasks.length === 0 ? (
                <div className="flex flex-col items-center py-8 text-center">
                  <CheckCircle2 className="h-8 w-8 text-[#22C55E]" />
                  <p className="mt-2 text-sm font-medium text-[#1E293B]">
                    No pending repair tasks assigned
                  </p>
                </div>
              ) : (
                stats.myTasks.map((t) => (
                  <div
                    key={t.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate("/maintenance")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        navigate("/maintenance");
                      }
                    }}
                    className={`flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center ${INTERACTIVE_ROW_CLASS}`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#2563EB]">
                          {t.taskCode}
                        </span>
                        <span className="text-xs font-medium text-[#64748B]">
                          {t.machineCode}
                        </span>
                        <PriorityBadge priority={t.priority} />
                      </div>
                      <p className="text-sm font-medium text-[#1E293B]">{t.title}</p>
                      <p className="text-xs text-[#64748B]">
                        Due {t.dueDate} · Est. {formatDurationMinutes(t.estimatedMinutes)}
                      </p>
                    </div>
                    <TaskStatusBadge status={t.status} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Problems Still Open</CardTitle>
              <CardDescription>Carried over from recent shifts</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {unresolvedHandovers.slice(0, 3).map((h) => (
                <div
                  key={h.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate("/handover")}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      navigate("/handover");
                    }
                  }}
                  className="cursor-pointer rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 space-y-2 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#FCD34D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#D97706]">
                      {h.shiftName.split(" ")[0]} {h.shiftName.split(" ")[1]}
                    </span>
                    <span className="text-[#F59E0B]">
                      {formatRelativeTime(h.submittedAt)}
                    </span>
                  </div>
                  <ul className="list-disc space-y-1 pl-4 text-xs text-[#92400E]">
                    {h.unresolvedIssues.map((issue, idx) => (
                      <li key={idx}>{issue}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // SUPERVISOR / MAIN EMPLOYEE DASHBOARD
  const repeatMachines = machines.filter(
    (m) => m.totalBreakdowns30d >= settings.repeatFaultThreshold
  );

  const downtimeTrend14d = useMemo(() => {
    const buckets: { date: string; downtimeMins: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const isoDay = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-US", {
        month: "short",
        day: "2-digit",
      });
      const dayMins = breakdowns
        .filter((b) => b.reportedAt.slice(0, 10) === isoDay)
        .reduce((sum, b) => sum + b.downtimeMinutes, 0);
      buckets.push({ date: label, downtimeMins: dayMins });
    }
    return buckets;
  }, [breakdowns]);

  return (
    <div className="space-y-6">
      <AnimatedContent
        trigger="mount"
        stagger={0.09}
        distance={22}
        duration={0.58}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <KpiCard
          label="Working Machines"
          value={stats.runningMachines}
          suffix={` / ${machines.length}`}
          sublabel={`${stats.downMachines} stopped · ${
            machines.filter((m) => m.status === "maintenance").length
          } being repaired`}
          icon={Cpu}
          tone={stats.downMachines > 0 ? "warning" : "success"}
          onClick={() => navigate("/machines")}
        />
        <KpiCard
          label="Active Breakdowns"
          value={stats.openBreakdowns.length}
          sublabel={`${
            stats.openBreakdowns.filter((b) => b.severity === "critical").length
          } stopped production line`}
          icon={AlertTriangle}
          tone={stats.openBreakdowns.length > 0 ? "critical" : "success"}
          onClick={() => navigate("/breakdowns?status=active")}
        />
        <KpiCard
          label="30-Day Downtime"
          value={Math.round(stats.totalDowntime30d / 60)}
          suffix=" hrs"
          sublabel={`${stats.totalDowntime30d} minutes lost in 30 days`}
          icon={Clock}
          tone="default"
          onClick={() => navigate("/analytics")}
        />
        <KpiCard
          label="Pending Repairs"
          value={stats.activeTasks.length}
          sublabel={`${
            tasks.filter((t) => t.status === "awaiting_parts").length
          } waiting for spare parts`}
          icon={Wrench}
          tone="default"
          onClick={() => navigate("/maintenance?status=active")}
        />
      </AnimatedContent>

      <AnimatedContent
        distance={22}
        duration={0.6}
        stagger={0.1}
        className="grid gap-6 lg:grid-cols-3"
      >
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Machine Downtime (Last 14 Days)</CardTitle>
              <CardDescription>
                Minutes lost each day across all production lines
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/analytics")}
            >
              View reports
            </Button>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={downtimeTrend14d}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="downtimeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748B" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <RechartsTooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#E2E8F0",
                      borderRadius: "8px",
                      fontSize: "12px",
                      color: "#1E293B",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="downtimeMins"
                    name="Downtime (mins)"
                    stroke="#2563EB"
                    strokeWidth={2}
                    fill="url(#downtimeGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <SpotlightCard
          theme="light"
          spotlightColor="#2563EB"
          intensity={0.15}
          spotlightSize={240}
          softness={0.7}
          shape="circle"
          borderGlow={0.6}
          proximity={80}
          smoothing={0.3}
          grain={0}
          ambient={false}
          flare
          className="flex flex-col"
        >
          <CardHeader>
            <CardTitle>Repeated Problems</CardTitle>
            <CardDescription>
              Machines with {settings.repeatFaultThreshold}+ breakdowns in {settings.repeatFaultWindowDays} days
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 space-y-3">
            {repeatMachines.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#64748B]">
                No repeated problems found.
              </p>
            ) : (
              repeatMachines.map((m) => (
                <div
                  key={m.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate("/breakdowns?repeat=1")}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      navigate("/breakdowns?repeat=1");
                    }
                  }}
                  className="cursor-pointer rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#FCA5A5] hover:bg-[#FEF2F2] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#DC2626]">
                      {m.code}
                    </span>
                    <span className="text-xs font-semibold text-[#EF4444] tabular-nums">
                      {m.totalBreakdowns30d} stops · {formatDurationMinutes(m.totalDowntimeMins30d)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-[#1E293B]">
                    {m.name}
                  </p>
                  <p className="mt-0.5 text-xs text-[#64748B]">{m.line}</p>
                </div>
              ))
            )}

            <div className="pt-2">
              <Button
                variant="outline"
                className="w-full"
                size="sm"
                onClick={() => navigate("/maintenance")}
              >
                Assign Repair Task
              </Button>
            </div>
          </CardContent>
        </SpotlightCard>
      </AnimatedContent>

      <AnimatedContent
        distance={22}
        duration={0.6}
        stagger={0.1}
        className="grid gap-6 lg:grid-cols-3"
      >
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Active Breakdowns</CardTitle>
              <CardDescription>
                Problems waiting for repair or final check
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate("/breakdowns?status=active")}>
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent>
            {stats.openBreakdowns.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#64748B]">
                All reported breakdowns are fixed.
              </p>
            ) : (
              <div className="space-y-3">
                {stats.openBreakdowns.map((b) => (
                  <div
                    key={b.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate("/breakdowns?status=active")}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        navigate("/breakdowns?status=active");
                      }
                    }}
                    className={`flex flex-col justify-between gap-3 p-3.5 sm:flex-row sm:items-center ${INTERACTIVE_ROW_CLASS}`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#1E293B]">
                          {b.ticketNumber}
                        </span>
                        <span className="text-xs font-semibold text-[#2563EB]">
                          {b.machineCode}
                        </span>
                        <SeverityBadge severity={b.severity} />
                      </div>
                      <p className="truncate text-sm font-medium text-[#1E293B]">
                        {b.title}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        Reported by {b.reportedByName} · {formatRelativeTime(b.reportedAt)}
                      </p>
                    </div>
                    <BreakdownStatusBadge status={b.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest updates across shifts and repairs</CardDescription>
          </CardHeader>
          <CardContent>
            <ActivityTimeline events={activities.slice(0, 5)} />
          </CardContent>
        </Card>
      </AnimatedContent>
    </div>
  );
}

function bStatusActive(status: string) {
  return status !== "completed";
}
