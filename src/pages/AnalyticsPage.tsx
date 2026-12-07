import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useData } from "@/context/DataContext";
import { DOWNTIME_TREND_14D } from "@/data/demoData";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { formatDurationMinutes } from "@/lib/utils";

const PIE_COLORS = ["#2563EB", "#D97706", "#DC2626", "#16A34A", "#64748B", "#0EA5E9"];

export function AnalyticsPage() {
  const { machines, breakdowns, settings, isDemoMode } = useData();
  const [range, setRange] = useState("14d");

  const trendData = useMemo(() => {
    const days = range === "7d" ? 7 : range === "30d" ? 30 : 14;
    if (isDemoMode && days <= 14) {
      return DOWNTIME_TREND_14D.slice(-days);
    }

    // Build daily buckets from live breakdown reports
    const buckets: { date: string; downtimeMins: number; breakdowns: number }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const isoDay = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-US", {
        month: "short",
        day: "2-digit",
      });
      const dayReports = breakdowns.filter(
        (b) => b.reportedAt.slice(0, 10) === isoDay
      );
      buckets.push({
        date: label,
        downtimeMins: dayReports.reduce((sum, b) => sum + b.downtimeMinutes, 0),
        breakdowns: dayReports.length,
      });
    }
    return buckets;
  }, [range, breakdowns, isDemoMode]);

  // Pareto calculation: machines sorted by downtime descending + cumulative %
  const paretoData = useMemo(() => {
    const sorted = [...machines]
      .filter((m) => m.totalDowntimeMins30d > 0)
      .sort((a, b) => b.totalDowntimeMins30d - a.totalDowntimeMins30d);

    const total = sorted.reduce((acc, m) => acc + m.totalDowntimeMins30d, 0) || 1;
    let running = 0;
    return sorted.map((m) => {
      running += m.totalDowntimeMins30d;
      return {
        code: m.code,
        downtimeMins: m.totalDowntimeMins30d,
        cumulativePct: Math.round((running / total) * 100),
      };
    });
  }, [machines]);

  // Fault category breakdown for Donut chart
  const categoryData = useMemo(() => {
    const counts: Record<string, number> = {};
    breakdowns.forEach((b) => {
      counts[b.faultCategory] = (counts[b.faultCategory] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [breakdowns]);

  const repeatMachines = useMemo(
    () =>
      machines.filter(
        (m) => m.totalBreakdowns30d >= settings.repeatFaultThreshold
      ),
    [machines, settings.repeatFaultThreshold]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-sm text-[#64748B]">
          Downtime concentration, Pareto root-cause analysis, and repeated fault intelligence.
        </p>
        <Select value={range} onValueChange={setRange}>
          <SelectTrigger className="w-40 bg-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">Last 7 Days</SelectItem>
            <SelectItem value="14d">Last 14 Days</SelectItem>
            <SelectItem value="30d">Last 30 Days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Area Chart + Donut Chart */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Unplanned Downtime Trend</CardTitle>
            <CardDescription>Daily downtime minutes across plant lines</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={trendData}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="analyticsArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                  <Tooltip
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
                    fill="url(#analyticsArea)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Fault Categories</CardTitle>
            <CardDescription>Distribution of reported breakdowns</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    {categoryData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5 text-xs">
              {categoryData.map((entry, idx) => (
                <div key={entry.name} className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  <span className="truncate text-[#475569]">
                    {entry.name} ({entry.value})
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Pareto Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Machine Downtime Pareto (30 Days)</CardTitle>
          <CardDescription>
            Downtime minutes per asset (bars) and cumulative impact % (line)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={paretoData}
                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 11, fill: "#475569" }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="left" tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 100]}
                  unit="%"
                  tick={{ fontSize: 11, fill: "#64748B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E2E8F0",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  yAxisId="left"
                  dataKey="downtimeMins"
                  name="Downtime (mins)"
                  fill="#2563EB"
                  radius={[6, 6, 0, 0]}
                  barSize={40}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="cumulativePct"
                  name="Cumulative %"
                  stroke="#D97706"
                  strokeWidth={2}
                  dot={{ r: 3, fill: "#D97706" }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Repeated Fault Intelligence */}
      <Card>
        <CardHeader>
          <CardTitle>Repeated Fault Watchlist</CardTitle>
          <CardDescription>
            Assets meeting or exceeding {settings.repeatFaultThreshold} breakdowns in {settings.repeatFaultWindowDays} days
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="px-5 py-3">Machine</th>
                  <th className="px-5 py-3">Line</th>
                  <th className="px-5 py-3 text-right">Faults (30d)</th>
                  <th className="px-5 py-3 text-right">Downtime (30d)</th>
                  <th className="px-5 py-3 text-right">Priority</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {repeatMachines.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-sm text-[#64748B]">
                      No machines currently exceed the repeated fault threshold.
                    </td>
                  </tr>
                ) : (
                  repeatMachines.map((m) => (
                    <tr key={m.id}>
                      <td className="px-5 py-3.5 font-medium text-[#1E293B]">
                        <span className="font-mono text-xs font-semibold text-[#2563EB] mr-2">
                          {m.code}
                        </span>
                        {m.name}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#64748B]">{m.line}</td>
                      <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-[#DC2626]">
                        {m.totalBreakdowns30d}
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-[#475569]">
                        {formatDurationMinutes(m.totalDowntimeMins30d)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Badge variant="critical">Root-Cause Review</Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
