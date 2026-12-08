import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  FileDown,
  Sparkles,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useData } from "@/context/DataContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { KpiCard } from "@/components/shared/KpiCard";
import { AnimatedContent } from "@/components/ui/animated-content";
import {
  ChecklistStatusBadge,
  RiskClassificationBadge,
} from "@/components/shared/StatusBadge";
import type { PredictiveReport, SensorTrendPoint } from "@/types";

export function PredictiveIntelligencePage() {
  const {
    machines,
    predictiveOverview,
    predictiveReports,
    fetchMachineTrends,
    generatePredictiveReport,
  } = useData();

  const [selectedMachineId, setSelectedMachineId] = useState(
    predictiveOverview[0]?.machineId ?? machines[0]?.id ?? ""
  );
  const [trends, setTrends] = useState<SensorTrendPoint[]>([]);
  const [trendsLoading, setTrendsLoading] = useState(false);
  const [trendsError, setTrendsError] = useState<string | null>(null);

  const [generating, setGenerating] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<PredictiveReport | null>(
    null
  );

  useEffect(() => {
    if (!selectedMachineId) {
      const fallback = predictiveOverview[0]?.machineId ?? machines[0]?.id ?? "";
      if (fallback) setSelectedMachineId(fallback);
    }
  }, [predictiveOverview, machines, selectedMachineId]);

  useEffect(() => {
    if (!selectedMachineId) return;
    let active = true;
    setTrendsLoading(true);
    setTrendsError(null);
    fetchMachineTrends(selectedMachineId)
      .then((data) => {
        if (active) setTrends(data);
      })
      .catch((err) => {
        if (active) {
          setTrends([]);
          setTrendsError(
            err instanceof Error
              ? err.message
              : "Sensor trends unavailable from backend."
          );
        }
      })
      .finally(() => {
        if (active) setTrendsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedMachineId, fetchMachineTrends]);

  const counts = useMemo(() => {
    return {
      normal: predictiveOverview.filter((m) => m.riskClassification === "normal")
        .length,
      abnormal: predictiveOverview.filter(
        (m) => m.riskClassification === "abnormal_trend"
      ).length,
      warning: predictiveOverview.filter(
        (m) => m.riskClassification === "maintenance_warning"
      ).length,
      critical: predictiveOverview.filter(
        (m) => m.riskClassification === "critical_finding"
      ).length,
      insufficient: predictiveOverview.filter(
        (m) => m.riskClassification === "insufficient_data"
      ).length,
    };
  }, [predictiveOverview]);

  const handleGenerateReport = async (machineId: string) => {
    setReportError(null);
    setGenerating(true);
    try {
      const rep = await generatePredictiveReport(machineId);
      setActiveReport(rep);
    } catch (err) {
      setReportError(
        err instanceof Error
          ? err.message
          : "Unable to generate AI report from Server 1."
      );
    } finally {
      setGenerating(false);
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-sm text-[#A1A1AA]">
          Machine condition trends, risk rankings, and AI-generated inspection reports from Server 1 &amp; Server 2.
        </p>
        {selectedMachineId && (
          <Button
            type="button"
            disabled={generating}
            onClick={() => void handleGenerateReport(selectedMachineId)}
          >
            <Sparkles className="h-4 w-4" />
            {generating ? "Generating Report..." : "Generate AI Report"}
          </Button>
        )}
      </div>

      {reportError && (
        <div className="flex items-start gap-2.5 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/15 p-3 text-xs text-[#F87171]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{reportError}</span>
        </div>
      )}

      {/* Risk Summary KPIs */}
      <AnimatedContent
        trigger="mount"
        distance={22}
        duration={0.58}
        stagger={0.08}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <KpiCard
          label="Normal Condition"
          value={counts.normal}
          sublabel="Within expected operating range"
          icon={Activity}
          tone="success"
        />
        <KpiCard
          label="Abnormal / Warning"
          value={counts.abnormal + counts.warning}
          sublabel={`${counts.abnormal} trend · ${counts.warning} warning`}
          icon={AlertTriangle}
          tone="warning"
        />
        <KpiCard
          label="Critical Findings"
          value={counts.critical}
          sublabel="Immediate inspection advised"
          icon={AlertCircle}
          tone="critical"
        />
        <KpiCard
          label="Insufficient Data"
          value={counts.insufficient}
          sublabel="Need more inspection logs"
          icon={Activity}
          tone="default"
        />
      </AnimatedContent>

      {/* Machine-Wise Risk Ranking */}
      <Card>
        <CardHeader>
          <CardTitle>Machine Health &amp; Risk Ranking</CardTitle>
          <CardDescription>
            Select a machine to view its temperature, vibration, and pressure trends
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.09] bg-[#18181B] text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  <th className="px-5 py-3.5">Machine</th>
                  <th className="px-5 py-3.5">Risk Classification</th>
                  <th className="px-5 py-3.5 text-right">Checklist Warnings</th>
                  <th className="px-5 py-3.5 text-right">Repeated Abnormalities</th>
                  <th className="px-5 py-3.5 text-right">Breakdowns (30d)</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07]">
                {predictiveOverview.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-12 text-center text-sm text-[#71717A]"
                    >
                      <p className="font-medium text-[#A1A1AA]">
                        Insufficient historical inspection data.
                      </p>
                      <p className="mt-1 text-xs text-[#71717A]">
                        Historical machine inspection readings are required before reliable trend analysis and risk classification can be calculated.
                      </p>
                    </td>
                  </tr>
                ) : (
                  predictiveOverview.map((item) => {
                    const isSelected = item.machineId === selectedMachineId;
                    return (
                      <tr
                        key={item.machineId}
                        onClick={() => setSelectedMachineId(item.machineId)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? "bg-[#202024]" : "hover:bg-[#18181B]"
                        }`}
                      >
                        <td className="px-5 py-3.5">
                          <span className="font-mono text-xs font-semibold text-[#A855F7]">
                            {item.machineCode}
                          </span>
                          <p className="font-medium text-[#FAFAFA]">
                            {item.machineName}
                          </p>
                          <p className="text-xs text-[#71717A]">
                            {item.summaryNote}
                          </p>
                        </td>
                        <td className="px-5 py-3.5">
                          <RiskClassificationBadge risk={item.riskClassification} />
                        </td>
                        <td className="px-5 py-3.5 text-right tabular-nums text-[#E4E4E7]">
                          {item.checklistWarningsCount}
                        </td>
                        <td className="px-5 py-3.5 text-right tabular-nums text-[#E4E4E7]">
                          {item.repeatedAbnormalitiesCount}
                        </td>
                        <td className="px-5 py-3.5 text-right tabular-nums text-[#A1A1AA]">
                          {item.breakdowns30d}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={generating}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleGenerateReport(item.machineId);
                            }}
                          >
                            AI Report
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Sensor Trends */}
      <AnimatedContent
        distance={22}
        duration={0.6}
        stagger={0.1}
        className="grid gap-6 lg:grid-cols-3"
      >
        {(
          [
            { key: "temperatureC", title: "Temperature Trend (°C)", color: "#EF4444" },
            { key: "vibrationMmS", title: "Vibration Trend (mm/s)", color: "#A855F7" },
            { key: "pressureBar", title: "Pressure Trend (bar)", color: "#F59E0B" },
          ] as const
        ).map((chart) => (
          <Card key={chart.key}>
            <CardHeader>
              <CardTitle className="text-sm">{chart.title}</CardTitle>
              <CardDescription>
                {trendsLoading
                  ? "Loading readings..."
                  : trendsError
                    ? "Waiting for backend data"
                    : trends.length === 0
                      ? "Insufficient historical data"
                      : `${trends.length} recorded points`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {trends.length === 0 ? (
                <div className="flex h-[180px] items-center justify-center rounded-lg border border-dashed border-white/[0.09] text-xs text-[#71717A]">
                  {trendsError ?? "No trend points available yet."}
                </div>
              ) : (
                <div className="h-[180px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={trends}
                      margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(255,255,255,0.08)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 10, fill: "#A1A1AA" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: "#A1A1AA" }}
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
                      <Line
                        type="monotone"
                        dataKey={chart.key}
                        stroke={chart.color}
                        strokeWidth={2}
                        dot={{ r: 2.5 }}
                        connectNulls
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </AnimatedContent>

      {/* Predictive Report History */}
      <Card>
        <CardHeader>
          <CardTitle>Predictive Report History</CardTitle>
          <CardDescription>
            AI-assisted inspection and maintenance reports generated by the backend
          </CardDescription>
        </CardHeader>
        <CardContent>
          {predictiveReports.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#71717A]">
              No predictive reports generated yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {predictiveReports.map((rep) => (
                <div
                  key={rep.id}
                  onClick={() => setActiveReport(rep)}
                  className="flex cursor-pointer flex-col justify-between gap-3 rounded-xl border border-white/[0.09] bg-[#18181B] p-4 transition-colors hover:border-[#A855F7]/50 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#A855F7]">
                        {rep.machineCode}
                      </span>
                      <RiskClassificationBadge risk={rep.riskClassification} />
                    </div>
                    <p className="text-sm font-medium text-[#FAFAFA]">
                      {rep.machineName}
                    </p>
                    <p className="text-xs text-[#71717A]">
                      Generated {new Date(rep.generatedAt).toLocaleString()}
                    </p>
                  </div>
                  <Button type="button" variant="outline" size="sm">
                    Open Report
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* AI-Generated Report Modal + Printable PDF View */}
      <Dialog
        open={Boolean(activeReport)}
        onOpenChange={(open) => !open && setActiveReport(null)}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl print:border-none print:bg-white print:text-black print:shadow-none">
          {activeReport && (
            <div className="space-y-5">
              <DialogHeader>
                <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#A855F7]">
                      {activeReport.machineCode}
                    </span>
                    <RiskClassificationBadge
                      risk={activeReport.riskClassification}
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handlePrintPdf}
                    className="print:hidden"
                  >
                    <FileDown className="h-4 w-4" />
                    Download PDF Report
                  </Button>
                </div>
                <DialogTitle>{activeReport.machineName}</DialogTitle>
                <DialogDescription>
                  {activeReport.line} · {activeReport.category} · Generated{" "}
                  {new Date(activeReport.generatedAt).toLocaleString()}
                </DialogDescription>
              </DialogHeader>

              {activeReport.latestInspection && (
                <div className="rounded-xl border border-white/[0.09] bg-[#18181B] p-4 text-xs space-y-1">
                  <p className="font-semibold text-[#FAFAFA]">
                    Latest Inspection Details
                  </p>
                  <p className="text-[#A1A1AA]">
                    Date: {activeReport.latestInspection.date} ·{" "}
                    {activeReport.latestInspection.shift} · Inspector:{" "}
                    {activeReport.latestInspection.inspectorName}
                    {activeReport.latestInspection.operatingHours != null
                      ? ` · ${activeReport.latestInspection.operatingHours} hrs`
                      : ""}
                  </p>
                </div>
              )}

              {activeReport.abnormalReadings.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                    Abnormal Readings
                  </h4>
                  <div className="space-y-1.5">
                    {activeReport.abnormalReadings.map((r, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3 py-2 text-xs"
                      >
                        <span className="font-medium text-[#FAFAFA]">
                          {r.metric}: {r.value}
                        </span>
                        <span className="text-[#FBBF24]">
                          Threshold: {r.baselineOrThreshold}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeReport.checklistFindings.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                    Checklist Findings
                  </h4>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {activeReport.checklistFindings.map((f) => (
                      <div
                        key={f.key}
                        className="rounded-lg border border-white/[0.09] bg-[#18181B] p-2.5 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-[#FAFAFA]">
                            {f.label}
                          </span>
                          <ChecklistStatusBadge status={f.status} />
                        </div>
                        {f.notes && (
                          <p className="text-[#A1A1AA]">{f.notes}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Historical Comparison
                </h4>
                <p className="text-sm text-[#E4E4E7]">
                  {activeReport.historicalComparison}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 rounded-xl border border-white/[0.09] bg-[#18181B] p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                    Possible Causes
                  </h4>
                  <ul className="list-disc space-y-1 pl-4 text-xs text-[#E4E4E7]">
                    {activeReport.possibleCauses.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-1.5 rounded-xl border border-white/[0.09] bg-[#18181B] p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                    Recommended Maintenance Actions
                  </h4>
                  <ul className="list-disc space-y-1 pl-4 text-xs text-[#E4E4E7]">
                    {activeReport.recommendedActions.map((a, idx) => (
                      <li key={idx}>{a}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  AI-Generated Explanation
                </h4>
                <p className="rounded-xl border border-[#A855F7]/25 bg-[#A855F7]/10 p-4 text-sm leading-relaxed text-[#FAFAFA]">
                  {activeReport.aiExplanation}
                </p>
              </div>

              <div className="rounded-xl border border-white/[0.09] bg-[#18181B] p-3.5 text-xs text-[#A1A1AA] space-y-1">
                <p>
                  <strong className="text-[#FAFAFA]">Data Sufficiency:</strong>{" "}
                  {activeReport.dataSufficiencyNote}
                </p>
                <p>
                  <strong className="text-[#FAFAFA]">Limitations:</strong>{" "}
                  {activeReport.predictionLimitations}
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
