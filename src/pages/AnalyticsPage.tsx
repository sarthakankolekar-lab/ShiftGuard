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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AnimatedContent } from "@/components/ui/animated-content";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { formatDurationMinutes } from "@/lib/utils";

const PIE_COLORS = ["#A855F7", "#F59E0B", "#EF4444", "#22C55E", "#71717A", "#38BDF8"];

export function AnalyticsPage() {
  const { machines, breakdowns, settings } = useData();
  const [range, setRange] = useState("14d");
  const [activeSlice, setActiveSlice] = useState<number | null>(null);
  const [pieTooltipPos, setPieTooltipPos] = useState<{
    x: number;
    y: number;
    tx: string;
    ty: string;
  } | null>(null);

  const trendData = useMemo(() => {
    const days = range === "7d" ? 7 : range === "30d" ? 30 : 14;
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
  }, [range, breakdowns]);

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
        <p className="text-sm text-[#A1A1AA]">
          See where machine downtime happens most and which machines keep breaking down.
        </p>
        <Select value={range} onValueChange={setRange}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">Last 7 Days</SelectItem>
            <SelectItem value="14d">Last 14 Days</SelectItem>
            <SelectItem value="30d">Last 30 Days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {machines.length === 0 && breakdowns.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm font-medium text-[#FAFAFA]">
              No analytics available yet.
            </p>
            <p className="mt-1 text-xs text-[#A1A1AA]">
              Downtime trends, fault distributions, and machine Pareto rankings will appear after real machine and breakdown records are entered.
            </p>
          </CardContent>
        </Card>
      ) : (
      <>

      {/* Area Chart + Donut Chart */}
      <AnimatedContent
        trigger="mount"
        distance={22}
        duration={0.58}
        stagger={0.1}
        className="grid gap-6 lg:grid-cols-3"
      >
        <SpotlightCard
          theme="dark"
          spotlightColor="#ffffff"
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
          className="lg:col-span-2"
        >
          <CardHeader>
            <CardTitle>Machine Downtime Trend</CardTitle>
            <CardDescription>Minutes lost each day across all lines</CardDescription>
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
                      <stop offset="5%" stopColor="#A855F7" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#A855F7" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#A1A1AA" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#A1A1AA" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#18181B",
                      borderColor: "rgba(255,255,255,0.12)",
                      borderRadius: "8px",
                      fontSize: "12px",
                      color: "#FAFAFA",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="downtimeMins"
                    name="Downtime (mins)"
                    stroke="#A855F7"
                    strokeWidth={2}
                    fill="url(#analyticsArea)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </SpotlightCard>

        <SpotlightCard
          theme="dark"
          spotlightColor="#ffffff"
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
        >
          <CardHeader>
            <CardTitle>Problem Types</CardTitle>
            <CardDescription>Most common types of breakdowns</CardDescription>
          </CardHeader>
          <CardContent>
            <div
              className="relative h-[200px] w-full"
              onMouseMove={(e) => {
                if (activeSlice === null) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const cx = rect.width / 2;
                const cy = rect.height / 2;
                const dx = e.clientX - rect.left - cx;
                const dy = e.clientY - rect.top - cy;
                const dist = Math.hypot(dx, dy) || 1;
                const pushRadius = 92;
                const px = cx + (dx / dist) * pushRadius;
                const py = cy + (dy / dist) * pushRadius;
                const tx = dx > 20 ? "0%" : dx < -20 ? "-100%" : "-50%";
                const ty = dy > 20 ? "0%" : dy < -20 ? "-100%" : "-50%";
                setPieTooltipPos({ x: px, y: py, tx, ty });
              }}
              onMouseLeave={() => {
                setActiveSlice(null);
                setPieTooltipPos(null);
              }}
            >
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                <span className="text-xl font-bold text-[#FAFAFA] tabular-nums">
                  {breakdowns.length}
                </span>
                <span className="text-[11px] text-[#A1A1AA]">Total</span>
              </div>

              {activeSlice !== null &&
                categoryData[activeSlice] &&
                pieTooltipPos && (
                  <div
                    className="pointer-events-none absolute z-20 flex items-center gap-2 whitespace-nowrap rounded-lg border border-white/[0.14] bg-[#18181B] px-2.5 py-1.5 text-xs font-medium text-[#FAFAFA] shadow-xl transition-all duration-100"
                    style={{
                      left: `${pieTooltipPos.x}px`,
                      top: `${pieTooltipPos.y}px`,
                      transform: `translate(${pieTooltipPos.tx}, ${pieTooltipPos.ty})`,
                    }}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          PIE_COLORS[activeSlice % PIE_COLORS.length],
                      }}
                    />
                    <span>
                      {categoryData[activeSlice].name} :{" "}
                      <strong className="font-semibold tabular-nums">
                        {categoryData[activeSlice].value}
                      </strong>
                    </span>
                  </div>
                )}

              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={54}
                    outerRadius={80}
                    paddingAngle={3}
                    stroke="none"
                    onMouseEnter={(_, idx) => setActiveSlice(idx)}
                    onMouseLeave={() => {
                      setActiveSlice(null);
                      setPieTooltipPos(null);
                    }}
                  >
                    {categoryData.map((_, idx) => (
                      <Cell
                        key={idx}
                        fill={PIE_COLORS[idx % PIE_COLORS.length]}
                        opacity={
                          activeSlice === null || activeSlice === idx ? 1 : 0.45
                        }
                        className="cursor-pointer transition-opacity duration-150 outline-none"
                      />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5 text-xs">
              {categoryData.map((entry, idx) => (
                <div
                  key={entry.name}
                  onMouseEnter={() => setActiveSlice(idx)}
                  onMouseLeave={() => setActiveSlice(null)}
                  className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 transition-colors hover:bg-[#18181B]"
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  <span className="truncate text-[#A1A1AA]">
                    {entry.name} ({entry.value})
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </SpotlightCard>
      </AnimatedContent>

      {/* Top Problem Machines (Pareto) */}
      <AnimatedContent distance={22} duration={0.6}>
        <Card>
          <CardHeader>
            <CardTitle>Top Problem Machines (30 Days)</CardTitle>
            <CardDescription>
              Ranks machines by total downtime minutes (bars) and combined share (line)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={paretoData}
                  margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" vertical={false} />
                  <XAxis dataKey="code" tick={{ fontSize: 11, fill: "#A1A1AA" }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11, fill: "#A1A1AA" }} axisLine={false} tickLine={false} />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    domain={[0, 100]}
                    unit="%"
                    tick={{ fontSize: 11, fill: "#A1A1AA" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#18181B",
                      borderColor: "rgba(255,255,255,0.12)",
                      borderRadius: "8px",
                      fontSize: "12px",
                      color: "#FAFAFA",
                    }}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="downtimeMins"
                    name="Downtime (mins)"
                    fill="#A855F7"
                    radius={[6, 6, 0, 0]}
                    barSize={40}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="cumulativePct"
                    name="Cumulative %"
                    stroke="#F59E0B"
                    strokeWidth={2}
                    dot={{ r: 3, fill: "#F59E0B" }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </AnimatedContent>

      {/* Repeated Problems Watchlist */}
      <Card>
        <CardHeader>
          <CardTitle>Repeated Problems Watchlist</CardTitle>
          <CardDescription>
            Machines with {settings.repeatFaultThreshold}+ breakdowns in {settings.repeatFaultWindowDays} days
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.09] bg-[#18181B] text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  <th className="px-5 py-3">Machine</th>
                  <th className="px-5 py-3">Line</th>
                  <th className="px-5 py-3 text-right">Faults (30d)</th>
                  <th className="px-5 py-3 text-right">Downtime (30d)</th>
                  <th className="px-5 py-3 text-right">Priority</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07]">
                {repeatMachines.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-sm text-[#71717A]">
                      No machines currently exceed the repeated fault threshold.
                    </td>
                  </tr>
                ) : (
                  repeatMachines.map((m) => (
                    <tr key={m.id}>
                      <td className="px-5 py-3.5 font-medium text-[#FAFAFA]">
                        <span className="font-mono text-xs font-semibold text-[#A855F7] mr-2">
                          {m.code}
                        </span>
                        {m.name}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#A1A1AA]">{m.line}</td>
                      <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-[#F87171]">
                        {m.totalBreakdowns30d}
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-[#A1A1AA]">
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
      </>
      )}
    </div>
  );
}
