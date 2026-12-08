import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  UploadCloud,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AnimatedContent } from "@/components/ui/animated-content";
import {
  ChecklistStatusBadge,
  RiskClassificationBadge,
} from "@/components/shared/StatusBadge";
import type {
  ChecklistFinding,
  ChecklistItemKey,
  ChecklistStatus,
  InspectionSensorKey,
  InspectionUploadPreview,
  InspectionUploadRow,
  ShiftName,
} from "@/types";

const CHECKLIST_ITEMS: Array<{ key: ChecklistItemKey; label: string }> = [
  { key: "oil_leakage", label: "Oil leakage" },
  { key: "unusual_noise", label: "Unusual noise" },
  { key: "overheating", label: "Overheating" },
  { key: "physical_damage", label: "Physical damage" },
  { key: "loose_components", label: "Loose components" },
  { key: "abnormal_vibration", label: "Abnormal vibration" },
  { key: "cooling_system", label: "Cooling system condition" },
  { key: "lubrication", label: "Lubrication condition" },
  { key: "electrical", label: "Electrical condition" },
];

const SENSOR_META: Array<{
  key: InspectionSensorKey;
  label: string;
  unit: string;
  placeholder: string;
}> = [
  { key: "temperature", label: "Temperature", unit: "°C", placeholder: "e.g. 64.5" },
  { key: "vibration", label: "Vibration", unit: "mm/s", placeholder: "e.g. 2.1" },
  { key: "pressure", label: "Pressure", unit: "bar", placeholder: "e.g. 6.8" },
  { key: "rpm", label: "RPM", unit: "rev/min", placeholder: "e.g. 1450" },
  { key: "operatingHours", label: "Operating Hours", unit: "hrs", placeholder: "e.g. 4120" },
];

function defaultSensorsForCategory(category: string): InspectionSensorKey[] {
  const c = category.toLowerCase();
  if (c.includes("press") || c.includes("hydraulic")) {
    return ["temperature", "vibration", "pressure", "operatingHours"];
  }
  if (c.includes("compressor")) {
    return ["temperature", "pressure", "rpm", "operatingHours"];
  }
  if (c.includes("conveyor")) {
    return ["temperature", "vibration", "operatingHours"];
  }
  return ["temperature", "vibration", "rpm", "operatingHours"];
}

function downloadCsvTemplate() {
  const headers = [
    "machineCode",
    "inspectionDate",
    "shift",
    "temperatureC",
    "vibrationMmS",
    "pressureBar",
    "rpm",
    "operatingHours",
    "observations",
  ];
  const csv = `${headers.join(",")}\n`;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "shiftguard_inspection_template.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export function DailyInspectionsPage() {
  const { user } = useAuth();
  const {
    machines,
    inspections,
    submitInspection,
    uploadInspectionFile,
    confirmInspectionUpload,
    isApiConfigured,
  } = useData();

  const [activeTab, setActiveTab] = useState("form");

  // Form state
  const [machineId, setMachineId] = useState(machines[0]?.id ?? "");
  const [inspectionDate, setInspectionDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [shift, setShift] = useState<ShiftName>(
    user?.shift ?? "Shift A (06:00–14:00)"
  );
  const [observations, setObservations] = useState("");
  const [enabledSensors, setEnabledSensors] = useState<InspectionSensorKey[]>([
    "temperature",
    "vibration",
    "pressure",
    "rpm",
    "operatingHours",
  ]);
  const [readings, setReadings] = useState<Record<InspectionSensorKey, string>>({
    temperature: "",
    vibration: "",
    pressure: "",
    rpm: "",
    operatingHours: "",
  });

  const [checklist, setChecklist] = useState<ChecklistFinding[]>(() =>
    CHECKLIST_ITEMS.map((item) => ({
      key: item.key,
      label: item.label,
      status: "normal",
      notes: "",
    }))
  );

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  // Bulk file upload state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [preview, setPreview] = useState<InspectionUploadPreview | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  const selectedMachine = useMemo(
    () => machines.find((m) => m.id === machineId) ?? null,
    [machines, machineId]
  );

  useEffect(() => {
    if (!machineId && machines.length > 0) {
      setMachineId(machines[0].id);
    }
  }, [machines, machineId]);

  useEffect(() => {
    if (selectedMachine) {
      setEnabledSensors(
        selectedMachine.enabledSensors ??
          defaultSensorsForCategory(selectedMachine.category)
      );
    }
  }, [selectedMachine]);

  const toggleSensor = (key: InspectionSensorKey) => {
    setEnabledSensors((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const updateChecklistItem = (
    key: ChecklistItemKey,
    patch: Partial<ChecklistFinding>
  ) => {
    setChecklist((prev) =>
      prev.map((item) => (item.key === key ? { ...item, ...patch } : item))
    );
  };

  const handleSubmitInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);

    if (!machineId) {
      setSubmitError("Please select a registered machine.");
      return;
    }

    const missingIssueNotes = checklist.find(
      (c) =>
        (c.status === "warning" || c.status === "critical") &&
        !c.notes?.trim()
    );
    if (missingIssueNotes) {
      setSubmitError(
        `Please add a description for "${missingIssueNotes.label}" (${missingIssueNotes.status}).`
      );
      return;
    }

    const parseNum = (val: string) =>
      val.trim() === "" ? null : Number(val);

    setSubmitting(true);
    try {
      const created = await submitInspection({
        machineId,
        inspectionDate,
        shift,
        readings: {
          temperatureC: enabledSensors.includes("temperature")
            ? parseNum(readings.temperature)
            : null,
          vibrationMmS: enabledSensors.includes("vibration")
            ? parseNum(readings.vibration)
            : null,
          pressureBar: enabledSensors.includes("pressure")
            ? parseNum(readings.pressure)
            : null,
          rpm: enabledSensors.includes("rpm") ? parseNum(readings.rpm) : null,
          operatingHours: enabledSensors.includes("operatingHours")
            ? parseNum(readings.operatingHours)
            : null,
        },
        checklist,
        observations: observations.trim() || undefined,
      });
      setSubmitSuccess(
        `Inspection saved for ${created.machineCode} (${created.inspectionDate}).`
      );
      setReadings({
        temperature: "",
        vibration: "",
        pressure: "",
        rpm: "",
        operatingHours: "",
      });
      setObservations("");
      setChecklist(
        CHECKLIST_ITEMS.map((item) => ({
          key: item.key,
          label: item.label,
          status: "normal",
          notes: "",
        }))
      );
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to submit inspection."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadFile = async () => {
    if (!selectedFile) return;
    setUploadError(null);
    setUploadSuccess(null);
    setUploading(true);
    try {
      const res = await uploadInspectionFile(selectedFile);
      setPreview(res);
    } catch (err) {
      setPreview(null);
      setUploadError(
        err instanceof Error
          ? err.message
          : "Unable to process inspection file on Server 1."
      );
    } finally {
      setUploading(false);
    }
  };

  const updatePreviewCell = (
    rowIndex: number,
    field: keyof InspectionUploadRow,
    value: string
  ) => {
    if (!preview) return;
    setPreview({
      ...preview,
      rows: preview.rows.map((r) =>
        r.rowIndex === rowIndex ? { ...r, [field]: value, errors: [] } : r
      ),
    });
  };

  const handleConfirmUpload = async () => {
    if (!preview) return;
    setUploadError(null);
    setConfirming(true);
    try {
      const count = await confirmInspectionUpload(preview.uploadId, preview.rows);
      setUploadSuccess(`Confirmed and saved ${count} inspection record(s).`);
      setPreview(null);
      setSelectedFile(null);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Failed to confirm inspection upload."
      );
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-sm text-[#A1A1AA]">
          Record daily machine readings, physical checks, or upload batch inspection sheets.
        </p>
        <Button type="button" variant="outline" size="sm" onClick={downloadCsvTemplate}>
          <Download className="h-4 w-4" />
          Download CSV Template
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList>
          <TabsTrigger value="form">Daily Check Form</TabsTrigger>
          <TabsTrigger value="upload">Excel / CSV Upload</TabsTrigger>
          <TabsTrigger value="history">
            History ({inspections.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: SINGLE MACHINE INSPECTION FORM */}
        <TabsContent value="form">
          <AnimatedContent trigger="mount" distance={20} duration={0.55}>
            <Card>
              <CardHeader>
                <CardTitle>Machine Inspection Check</CardTitle>
                <CardDescription>
                  Select the machine, enter sensor readings, and mark physical conditions.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {machines.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/[0.12] p-8 text-center text-sm text-[#A1A1AA]">
                    No registered machines available. Add machines in the Machines page (requires connected backend).
                  </div>
                ) : (
                  <form onSubmit={handleSubmitInspection} className="space-y-6">
                    {submitError && (
                      <div className="flex items-start gap-2.5 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/15 p-3 text-xs text-[#F87171]">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{submitError}</span>
                      </div>
                    )}
                    {submitSuccess && (
                      <div className="flex items-start gap-2.5 rounded-lg border border-[#22C55E]/30 bg-[#22C55E]/15 p-3 text-xs text-[#4ADE80]">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{submitSuccess}</span>
                      </div>
                    )}

                    {/* Basic Details */}
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="space-y-1.5">
                        <Label>Machine *</Label>
                        <Select value={machineId} onValueChange={setMachineId}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select machine" />
                          </SelectTrigger>
                          <SelectContent>
                            {machines.map((m) => (
                              <SelectItem key={m.id} value={m.id}>
                                {m.code} — {m.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="insp-date">Inspection Date</Label>
                        <Input
                          id="insp-date"
                          type="date"
                          value={inspectionDate}
                          onChange={(e) => setInspectionDate(e.target.value)}
                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label>Shift</Label>
                        <Select
                          value={shift}
                          onValueChange={(v) => setShift(v as ShiftName)}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Shift A (06:00–14:00)">Shift A</SelectItem>
                            <SelectItem value="Shift B (14:00–22:00)">Shift B</SelectItem>
                            <SelectItem value="Shift C (22:00–06:00)">Shift C</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label>Inspector</Label>
                        <Input value={user?.name ?? ""} disabled />
                      </div>
                    </div>

                    {/* Configurable Sensor Readings */}
                    <div className="space-y-3 rounded-xl border border-white/[0.09] bg-[#18181B] p-4">
                      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                        <div>
                          <h4 className="text-sm font-semibold text-[#FAFAFA]">
                            Machine Readings
                          </h4>
                          <p className="text-xs text-[#A1A1AA]">
                            Toggle sensors available on {selectedMachine?.code ?? "this machine"}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {SENSOR_META.map((s) => {
                            const active = enabledSensors.includes(s.key);
                            return (
                              <button
                                key={s.key}
                                type="button"
                                onClick={() => toggleSensor(s.key)}
                                className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                                  active
                                    ? "border-[#A855F7] bg-[#A855F7]/20 text-[#E9D5FF]"
                                    : "border-white/[0.1] bg-[#111111] text-[#71717A] hover:text-[#FAFAFA]"
                                }`}
                              >
                                {s.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                        {SENSOR_META.filter((s) =>
                          enabledSensors.includes(s.key)
                        ).map((s) => (
                          <div key={s.key} className="space-y-1.5">
                            <Label htmlFor={`sensor-${s.key}`}>
                              {s.label} ({s.unit})
                            </Label>
                            <Input
                              id={`sensor-${s.key}`}
                              type="number"
                              step="any"
                              placeholder={s.placeholder}
                              value={readings[s.key]}
                              onChange={(e) =>
                                setReadings({
                                  ...readings,
                                  [s.key]: e.target.value,
                                })
                              }
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Physical Checklist */}
                    <div className="space-y-3">
                      <h4 className="text-sm font-semibold text-[#FAFAFA]">
                        Physical Inspection Checklist
                      </h4>
                      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                        {checklist.map((item) => {
                          const needsNotes =
                            item.status === "warning" || item.status === "critical";
                          return (
                            <div
                              key={item.key}
                              className="rounded-xl border border-white/[0.09] bg-[#18181B] p-3.5 space-y-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-medium text-[#FAFAFA]">
                                  {item.label}
                                </span>
                                <ChecklistStatusBadge status={item.status} />
                              </div>

                              <Select
                                value={item.status}
                                onValueChange={(v) =>
                                  updateChecklistItem(item.key, {
                                    status: v as ChecklistStatus,
                                  })
                                }
                              >
                                <SelectTrigger className="h-8 text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="normal">Normal</SelectItem>
                                  <SelectItem value="warning">Warning</SelectItem>
                                  <SelectItem value="critical">Critical</SelectItem>
                                  <SelectItem value="not_applicable">
                                    Not applicable
                                  </SelectItem>
                                </SelectContent>
                              </Select>

                              {needsNotes && (
                                <Input
                                  placeholder={`Describe ${item.label.toLowerCase()} issue...`}
                                  value={item.notes ?? ""}
                                  onChange={(e) =>
                                    updateChecklistItem(item.key, {
                                      notes: e.target.value,
                                    })
                                  }
                                  className="h-8 text-xs"
                                  required
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="insp-obs">Additional Observations</Label>
                      <Textarea
                        id="insp-obs"
                        placeholder="Notes on machine sound, heat, or operator feedback..."
                        value={observations}
                        onChange={(e) => setObservations(e.target.value)}
                      />
                    </div>

                    <div className="flex justify-end">
                      <Button type="submit" disabled={submitting}>
                        <ClipboardCheck className="h-4 w-4" />
                        {submitting ? "Submitting to Server 1..." : "Submit Inspection"}
                      </Button>
                    </div>
                  </form>
                )}
              </CardContent>
            </Card>
          </AnimatedContent>
        </TabsContent>

        {/* TAB 2: EXCEL / CSV FILE UPLOAD */}
        <TabsContent value="upload">
          <Card>
            <CardHeader>
              <CardTitle>Upload Daily Inspection Sheet</CardTitle>
              <CardDescription>
                Upload an Excel (.xlsx, .xls) or CSV (.csv) file. Server 1 extracts and validates rows before saving.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {!isApiConfigured && (
                <div className="rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-3.5 text-xs text-[#FDE68A]">
                  File processing requires Server 1 (<code className="rounded bg-black/30 px-1 py-0.5">VITE_API_BASE_URL</code>) to be connected. Upload will not be simulated locally.
                </div>
              )}

              {uploadError && (
                <div className="flex items-start gap-2.5 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/15 p-3 text-xs text-[#F87171]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{uploadError}</span>
                </div>
              )}

              {uploadSuccess && (
                <div className="flex items-start gap-2.5 rounded-lg border border-[#22C55E]/30 bg-[#22C55E]/15 p-3 text-xs text-[#4ADE80]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{uploadSuccess}</span>
                </div>
              )}

              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  if (file) setSelectedFile(file);
                }}
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.15] bg-[#18181B] px-6 py-8 text-center transition-colors hover:border-[#A855F7] hover:bg-[#A855F7]/10"
              >
                <UploadCloud className="mb-2 h-8 w-8 text-[#A1A1AA]" />
                <p className="text-sm font-medium text-[#FAFAFA]">
                  {selectedFile
                    ? selectedFile.name
                    : "Click or drop Excel / CSV inspection file"}
                </p>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  Supported formats: .xlsx, .xls, .csv
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    setSelectedFile(file);
                    setPreview(null);
                  }}
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={downloadCsvTemplate}
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  Download Template (.csv)
                </Button>
                <Button
                  type="button"
                  disabled={!selectedFile || uploading}
                  onClick={() => void handleUploadFile()}
                >
                  {uploading ? "Processing File..." : "Upload & Validate"}
                </Button>
              </div>

              {preview && (
                <div className="space-y-4 border-t border-white/[0.09] pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-[#FAFAFA]">
                        Extracted Records Preview ({preview.fileName})
                      </h4>
                      <p className="text-xs text-[#A1A1AA]">
                        {preview.validRows} valid · {preview.errorRows} with errors. Edit cells below to fix validation issues.
                      </p>
                    </div>
                    <Button
                      type="button"
                      disabled={confirming}
                      onClick={() => void handleConfirmUpload()}
                    >
                      {confirming ? "Saving..." : "Confirm Submission"}
                    </Button>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-white/[0.09]">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-white/[0.09] bg-[#18181B] text-[#A1A1AA]">
                          <th className="px-3 py-2.5">Row</th>
                          <th className="px-3 py-2.5">Machine Code</th>
                          <th className="px-3 py-2.5">Date</th>
                          <th className="px-3 py-2.5">Temp (°C)</th>
                          <th className="px-3 py-2.5">Vibration</th>
                          <th className="px-3 py-2.5">Pressure</th>
                          <th className="px-3 py-2.5">Validation</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.07]">
                        {preview.rows.map((row) => (
                          <tr key={row.rowIndex}>
                            <td className="px-3 py-2 text-[#71717A] tabular-nums">
                              {row.rowIndex}
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                value={row.machineCode}
                                onChange={(e) =>
                                  updatePreviewCell(
                                    row.rowIndex,
                                    "machineCode",
                                    e.target.value
                                  )
                                }
                                className="h-7 text-xs"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                value={row.inspectionDate}
                                onChange={(e) =>
                                  updatePreviewCell(
                                    row.rowIndex,
                                    "inspectionDate",
                                    e.target.value
                                  )
                                }
                                className="h-7 text-xs"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                value={row.temperatureC ?? ""}
                                onChange={(e) =>
                                  updatePreviewCell(
                                    row.rowIndex,
                                    "temperatureC",
                                    e.target.value
                                  )
                                }
                                className="h-7 w-20 text-xs"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                value={row.vibrationMmS ?? ""}
                                onChange={(e) =>
                                  updatePreviewCell(
                                    row.rowIndex,
                                    "vibrationMmS",
                                    e.target.value
                                  )
                                }
                                className="h-7 w-20 text-xs"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                value={row.pressureBar ?? ""}
                                onChange={(e) =>
                                  updatePreviewCell(
                                    row.rowIndex,
                                    "pressureBar",
                                    e.target.value
                                  )
                                }
                                className="h-7 w-20 text-xs"
                              />
                            </td>
                            <td className="px-3 py-2">
                              {row.errors.length > 0 ? (
                                <span className="text-[#F87171]">
                                  {row.errors.join("; ")}
                                </span>
                              ) : (
                                <span className="text-[#4ADE80]">Valid</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: INSPECTION HISTORY */}
        <TabsContent value="history">
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.09] bg-[#18181B] text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                      <th className="px-5 py-3.5">Date & Shift</th>
                      <th className="px-5 py-3.5">Machine</th>
                      <th className="px-5 py-3.5">Inspector</th>
                      <th className="px-5 py-3.5">Readings</th>
                      <th className="px-5 py-3.5">Condition</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.07]">
                    {inspections.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-5 py-12 text-center text-sm text-[#71717A]"
                        >
                          <div className="flex flex-col items-center gap-3">
                            <p className="text-[#A1A1AA]">
                              No inspections submitted yet.
                            </p>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => setActiveTab("form")}
                            >
                              <ClipboardCheck className="h-4 w-4" />
                              Start first inspection
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      inspections.map((ins) => (
                        <tr key={ins.id}>
                          <td className="px-5 py-3.5 text-xs text-[#FAFAFA] tabular-nums">
                            <p className="font-medium">{ins.inspectionDate}</p>
                            <p className="text-[#71717A]">{ins.shift}</p>
                          </td>
                          <td className="px-5 py-3.5">
                            <span className="font-mono text-xs font-semibold text-[#A855F7]">
                              {ins.machineCode}
                            </span>
                            <p className="text-xs text-[#A1A1AA]">
                              {ins.machineName}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-xs text-[#E4E4E7]">
                            {ins.inspectorName}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-[#A1A1AA] tabular-nums">
                            {[
                              ins.readings.temperatureC != null &&
                                `${ins.readings.temperatureC}°C`,
                              ins.readings.vibrationMmS != null &&
                                `${ins.readings.vibrationMmS} mm/s`,
                              ins.readings.pressureBar != null &&
                                `${ins.readings.pressureBar} bar`,
                            ]
                              .filter(Boolean)
                              .join(" · ") || "—"}
                          </td>
                          <td className="px-5 py-3.5">
                            {ins.riskClassification ? (
                              <RiskClassificationBadge
                                risk={ins.riskClassification}
                              />
                            ) : (
                              <span className="text-xs text-[#71717A]">
                                Recorded
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
