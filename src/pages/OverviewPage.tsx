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
import { DOWNTIME_TREND_14D } from "@/data/demoData";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard } from "@/components/shared/KpiCard";
import { ActivityTimeline } from "@/components/shared/ActivityTimeline";
import {
  BreakdownStatusBadge,
  MachineStatusBadge,
  PriorityBadge,
  SeverityBadge,
  TaskStatusBadge,
} from "@/components/shared/StatusBadge";
import { formatDurationMinutes, formatRelativeTime } from "@/lib/utils";

export function OverviewPage() {
  const { user } = useAuth();
  const { machines, breakdowns, tasks, handovers, activities, settings } = useData();
  const navigate = useNavigate();

  const stats = useMemo(() => {
    const runningMachines = machines.filter((m) => m.status === "running").length;
    const downMachines = machines.filter((m) => m.status === "down").length;
    const openBreakdowns = breakdowns.filter((b) => b.status !== "resolved");
    const repeatFaults = breakdowns.filter((b) => b.isRepeatedFault);
    const activeTasks = tasks.filter((t) => t.status !== "completed");
    const myTasks = tasks.filter(
      (t) => t.assignedToUid === user?.uid && t.status !== "completed"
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

  // OPERATOR DASHBOARD
  if (user.role === "operator") {
    const myBreakdowns = breakdowns.filter(
      (b) => b.reportedByUid === user.uid || b.status !== "resolved"
    );

    return (
      <div className="space-y-6">
        {/* Role Welcome & Quick Actions */}
        <Card>
          <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#64748B]">
                Operator Station · {user.department}
              </p>
              <h2 className="mt-1 text-lg font-semibold text-[#1E293B]">
                Welcome back, {user.name}
              </h2>
              <p className="text-sm text-[#64748B]">
                Report machine faults immediately and log shift-end handover notes for the incoming team.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button onClick={() => navigate("/breakdowns?new=1")}>
                <Plus className="h-4 w-4" />
                Report Breakdown
              </Button>
              <Button variant="outline" onClick={() => navigate("/handover?new=1")}>
                <Repeat className="h-4 w-4" />
                Submit Handover
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 sm:grid-cols-3">
          <KpiCard
            label="Machines Running"
            value={stats.runningMachines}
            suffix={` / ${machines.length}`}
            sublabel={`${stats.downMachines} currently down`}
            icon={Cpu}
            tone={stats.downMachines > 0 ? "warning" : "success"}
            onClick={() => navigate("/machines")}
          />
          <KpiCard
            label="Open Breakdowns"
            value={stats.openBreakdowns.length}
            sublabel="Active floor incidents"
            icon={AlertTriangle}
            tone={stats.openBreakdowns.length > 0 ? "critical" : "success"}
            onClick={() => navigate("/breakdowns")}
          />
          <KpiCard
            label="Pending Handovers"
            value={handovers.filter((h) => h.status === "open").length}
            sublabel="Awaiting supervisor review"
            icon={Repeat}
            onClick={() => navigate("/handover")}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Tracked Breakdowns</CardTitle>
                <CardDescription>Live repair status of reported issues</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate("/breakdowns")}>
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {myBreakdowns.slice(0, 4).map((b) => (
                <div
                  key={b.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-[#E2E8F0] p-3.5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#2563EB]">
                        {b.machineCode}
                      </span>
                      <span className="text-xs text-[#94A3B8]">·</span>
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
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Floor Equipment Status</CardTitle>
                <CardDescription>Current operating state by line</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate("/machines")}>
                All machines <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {machines.slice(0, 5).map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-lg border border-[#E2E8F0] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#1E293B]">
                      {m.code} — {m.name}
                    </p>
                    <p className="text-xs text-[#64748B]">{m.line}</p>
                  </div>
                  <MachineStatusBadge status={m.status} />
                </div>
              ))}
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label="My Assigned Tasks"
            value={stats.myTasks.length}
            sublabel="Open maintenance work orders"
            icon={Wrench}
            tone={stats.myTasks.length > 0 ? "default" : "success"}
            onClick={() => navigate("/maintenance")}
          />
          <KpiCard
            label="Active Breakdowns"
            value={stats.openBreakdowns.length}
            sublabel="Requiring repair attention"
            icon={AlertTriangle}
            tone={stats.openBreakdowns.length > 0 ? "critical" : "success"}
            onClick={() => navigate("/breakdowns")}
          />
          <KpiCard
            label="Repeated Faults (30d)"
            value={stats.repeatFaults.length}
            sublabel={`Threshold: ≥${settings.repeatFaultThreshold} faults`}
            icon={Repeat}
            tone="warning"
            onClick={() => navigate("/breakdowns")}
          />
          <KpiCard
            label="Unresolved Handover Items"
            value={unresolvedHandovers.reduce(
              (acc, h) => acc + h.unresolvedIssues.length,
              0
            )}
            sublabel="Flagged by shift operators"
            icon={Clock}
            onClick={() => navigate("/handover")}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Assigned Maintenance Queue</CardTitle>
                <CardDescription>
                  Prioritized tasks assigned to {user.name}
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => navigate("/maintenance")}>
                Open queue
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {stats.myTasks.length === 0 ? (
                <div className="flex flex-col items-center py-8 text-center">
                  <CheckCircle2 className="h-8 w-8 text-[#16A34A]" />
                  <p className="mt-2 text-sm font-medium text-[#1E293B]">
                    No pending tasks assigned
                  </p>
                </div>
              ) : (
                stats.myTasks.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => navigate("/maintenance")}
                    className="flex cursor-pointer flex-col justify-between gap-3 rounded-lg border border-[#E2E8F0] p-4 transition-colors hover:border-[#CBD5E1] sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#2563EB]">
                          {t.taskCode}
                        </span>
                        <span className="text-xs font-medium text-[#475569]">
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
              <CardTitle>Unresolved Handover Issues</CardTitle>
              <CardDescription>Items carried over from recent shifts</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {unresolvedHandovers.slice(0, 3).map((h) => (
                <div
                  key={h.id}
                  className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB]/60 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#92400E]">
                      {h.shiftName.split(" ")[0]} {h.shiftName.split(" ")[1]}
                    </span>
                    <span className="text-[#B45309]">
                      {formatRelativeTime(h.submittedAt)}
                    </span>
                  </div>
                  <ul className="list-disc space-y-1 pl-4 text-xs text-[#78350F]">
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

  // SUPERVISOR DASHBOARD (Default Factory-Wide Overview)
  const repeatMachines = machines.filter(
    (m) => m.totalBreakdowns30d >= settings.repeatFaultThreshold
  );

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Machines Operational"
          value={stats.runningMachines}
          suffix={` / ${machines.length}`}
          sublabel={`${stats.downMachines} down · ${
            machines.filter((m) => m.status === "maintenance").length
          } in maintenance`}
          icon={Cpu}
          tone={stats.downMachines > 0 ? "warning" : "success"}
          onClick={() => navigate("/machines")}
        />
        <KpiCard
          label="Open Breakdowns"
          value={stats.openBreakdowns.length}
          sublabel={`${
            stats.openBreakdowns.filter((b) => b.severity === "critical").length
          } critical priority`}
          icon={AlertTriangle}
          tone={stats.openBreakdowns.length > 0 ? "critical" : "success"}
          onClick={() => navigate("/breakdowns")}
        />
        <KpiCard
          label="30-Day Downtime"
          value={Math.round(stats.totalDowntime30d / 60)}
          suffix=" hrs"
          sublabel={`${stats.totalDowntime30d} total minutes logged`}
          icon={Clock}
          tone="default"
          onClick={() => navigate("/analytics")}
        />
        <KpiCard
          label="Active Maintenance"
          value={stats.activeTasks.length}
          sublabel={`${
            tasks.filter((t) => t.status === "awaiting_parts").length
          } awaiting spare parts`}
          icon={Wrench}
          tone="default"
          onClick={() => navigate("/maintenance")}
        />
      </div>

      {/* Main Content Grid: Downtime Trend + Repeated Faults Priority */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>14-Day Factory Downtime Trend</CardTitle>
              <CardDescription>
                Daily unplanned downtime (minutes) across all production lines
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/analytics")}
            >
              Full analytics
            </Button>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={DOWNTIME_TREND_14D}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="downtimeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.18} />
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

        {/* Actionable Maintenance Priorities */}
        <Card>
          <CardHeader>
            <CardTitle>Repeated Fault Alerts</CardTitle>
            <CardDescription>
              Machines with ≥{settings.repeatFaultThreshold} breakdowns in {settings.repeatFaultWindowDays} days
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {repeatMachines.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#64748B]">
                No repeated fault patterns detected.
              </p>
            ) : (
              repeatMachines.map((m) => (
                <div
                  key={m.id}
                  onClick={() => navigate("/machines")}
                  className="cursor-pointer rounded-lg border border-[#FECACA] bg-[#FEF2F2]/60 p-3.5 transition-colors hover:bg-[#FEF2F2]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#B91C1C]">
                      {m.code}
                    </span>
                    <span className="text-xs font-semibold text-[#DC2626] tabular-nums">
                      {m.totalBreakdowns30d} faults · {formatDurationMinutes(m.totalDowntimeMins30d)}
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
                Assign Preventive Maintenance
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Open Breakdowns + Activity Timeline */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Active Breakdowns</CardTitle>
              <CardDescription>
                Incidents requiring dispatch or verification
              </CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate("/breakdowns")}>
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent>
            {stats.openBreakdowns.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#64748B]">
                All reported breakdowns are resolved.
              </p>
            ) : (
              <div className="space-y-3">
                {stats.openBreakdowns.map((b) => (
                  <div
                    key={b.id}
                    onClick={() => navigate("/breakdowns")}
                    className="flex cursor-pointer flex-col justify-between gap-3 rounded-lg border border-[#E2E8F0] p-3.5 transition-colors hover:border-[#CBD5E1] sm:flex-row sm:items-center"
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
            <CardTitle>Recent Plant Activity</CardTitle>
            <CardDescription>Live log across shifts & repairs</CardDescription>
          </CardHeader>
          <CardContent>
            <ActivityTimeline events={activities.slice(0, 5)} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
