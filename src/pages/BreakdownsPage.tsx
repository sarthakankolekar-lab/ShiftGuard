import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, Plus, Repeat, Search } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  BreakdownStatusBadge,
  SeverityBadge,
} from "@/components/shared/StatusBadge";
import { FileUploadCard } from "@/components/shared/FileUploadCard";
import { formatDurationMinutes, formatRelativeTime } from "@/lib/utils";
import type {
  BreakdownAttachment,
  BreakdownReport,
  BreakdownSeverity,
  BreakdownStatus,
} from "@/types";

export function BreakdownsPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { machines, breakdowns, users, reportBreakdown, updateBreakdownStatus } =
    useData();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [reportOpen, setReportOpen] = useState(
    searchParams.get("new") === "1"
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Report breakdown form
  const [machineId, setMachineId] = useState(machines[0]?.id ?? "");

  useEffect(() => {
    if (!machineId && machines.length > 0) {
      setMachineId(machines[0].id);
    }
  }, [machines, machineId]);

  const selected = useMemo(
    () => breakdowns.find((b) => b.id === selectedId) ?? null,
    [breakdowns, selectedId]
  );
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [faultCategory, setFaultCategory] =
    useState<BreakdownReport["faultCategory"]>("Mechanical");
  const [severity, setSeverity] = useState<BreakdownSeverity>("high");
  const [attachments, setAttachments] = useState<BreakdownAttachment[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const canReport = user?.role === "supervisor" || user?.role === "operator";
  const canManage = user?.role === "supervisor" || user?.role === "technician";
  const technicians = users.filter(
    (u) => u.role === "technician" && u.status === "active"
  );

  const filtered = useMemo(() => {
    return breakdowns.filter((b) => {
      const matchesQ =
        !query.trim() ||
        b.ticketNumber.toLowerCase().includes(query.toLowerCase()) ||
        b.machineCode.toLowerCase().includes(query.toLowerCase()) ||
        b.title.toLowerCase().includes(query.toLowerCase());
      const matchesS = statusFilter === "all" || b.status === statusFilter;
      return matchesQ && matchesS;
    });
  }, [breakdowns, query, statusFilter]);

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !machineId || !title.trim()) return;
    setFormError(null);
    setSubmitting(true);
    try {
      await reportBreakdown({
        machineId,
        title,
        description,
        faultCategory,
        severity,
        reportedBy: user,
        attachments,
      });
      setTitle("");
      setDescription("");
      setAttachments([]);
      setReportOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to submit breakdown.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#94A3B8]" />
            <Input
              placeholder="Search ticket, machine, fault..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9 bg-white"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-44 bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="acknowledged">Acknowledged</SelectItem>
              <SelectItem value="in_repair">In Repair</SelectItem>
              <SelectItem value="resolved">Resolved</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {canReport && (
          <Dialog open={reportOpen} onOpenChange={setReportOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" />
                Report Breakdown
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
              <DialogHeader>
                <DialogTitle>Report Machine Breakdown</DialogTitle>
                <DialogDescription>
                  Log a floor breakdown. Repeated faults on the same machine are flagged automatically.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleReport} className="space-y-4">
                {formError && (
                  <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-xs text-[#B91C1C]">
                    {formError}
                  </div>
                )}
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

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Fault Category</Label>
                    <Select
                      value={faultCategory}
                      onValueChange={(v) =>
                        setFaultCategory(v as BreakdownReport["faultCategory"])
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Mechanical">Mechanical</SelectItem>
                        <SelectItem value="Electrical">Electrical</SelectItem>
                        <SelectItem value="Hydraulic">Hydraulic</SelectItem>
                        <SelectItem value="Pneumatic">Pneumatic</SelectItem>
                        <SelectItem value="PLC / Controls">PLC / Controls</SelectItem>
                        <SelectItem value="Thermal">Thermal</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Severity</Label>
                    <Select
                      value={severity}
                      onValueChange={(v) => setSeverity(v as BreakdownSeverity)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="critical">Critical (Line Stop)</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="low">Low</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bd-title">Fault Summary *</Label>
                  <Input
                    id="bd-title"
                    placeholder="e.g. Spindle coolant pressure alarm 151"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bd-desc">Observed Symptoms & Context</Label>
                  <Textarea
                    id="bd-desc"
                    placeholder="Describe alarm codes, unusual noise, or when the fault occurred..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Attachments (Optional)</Label>
                  <FileUploadCard files={attachments} onChange={setAttachments} />
                </div>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setReportOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Submitting..." : "Submit Breakdown"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Breakdowns Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="px-5 py-3.5">Ticket</th>
                  <th className="px-5 py-3.5">Machine & Issue</th>
                  <th className="px-5 py-3.5">Severity</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Technician</th>
                  <th className="px-5 py-3.5 text-right">Reported</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-10 text-center text-sm text-[#64748B]"
                    >
                      No breakdown reports found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((b) => (
                    <tr
                      key={b.id}
                      onClick={() => setSelectedId(b.id)}
                      className="cursor-pointer transition-colors hover:bg-[#F8FAFC]"
                    >
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#475569]">
                        {b.ticketNumber}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#2563EB]">
                            {b.machineCode}
                          </span>
                          {b.isRepeatedFault && (
                            <Badge variant="warning" className="text-[11px]">
                              <Repeat className="h-3 w-3" />
                              Repeat #{b.repeatCount30d}
                            </Badge>
                          )}
                        </div>
                        <p className="mt-0.5 font-medium text-[#1E293B]">
                          {b.title}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {b.faultCategory} · Reported by {b.reportedByName}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <SeverityBadge severity={b.severity} />
                      </td>
                      <td className="px-5 py-3.5">
                        <BreakdownStatusBadge status={b.status} />
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#475569]">
                        {b.assignedTechnicianName ?? (
                          <span className="text-[#94A3B8]">Unassigned</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right text-xs text-[#64748B] tabular-nums">
                        {formatRelativeTime(b.reportedAt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Breakdown Detail Sheet */}
      <Sheet
        open={Boolean(selected)}
        onOpenChange={(open) => !open && setSelectedId(null)}
      >
        <SheetContent className="overflow-y-auto">
          {selected && (
            <div className="flex flex-col">
              <SheetHeader>
                <div className="flex items-center gap-2 pr-6">
                  <span className="font-mono text-xs font-bold text-[#475569]">
                    {selected.ticketNumber}
                  </span>
                  <SeverityBadge severity={selected.severity} />
                  <BreakdownStatusBadge status={selected.status} />
                </div>
                <SheetTitle>{selected.title}</SheetTitle>
                <SheetDescription>
                  {selected.machineCode} — {selected.machineName}
                </SheetDescription>
              </SheetHeader>

              <div className="space-y-5 p-6">
                {selected.isRepeatedFault && (
                  <div className="flex items-start gap-2.5 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                    <div>
                      <p className="font-semibold">Repeated Fault Detected</p>
                      <p className="mt-0.5">
                        This machine has experienced {selected.repeatCount30d} breakdowns within the configured window. Consider scheduling a root-cause preventive task.
                      </p>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Description
                  </p>
                  <p className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-sm text-[#1E293B]">
                    {selected.description || "No additional symptoms provided."}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="text-[#64748B]">Fault Category</p>
                    <p className="mt-0.5 font-medium text-[#1E293B]">
                      {selected.faultCategory}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Reported By</p>
                    <p className="mt-0.5 font-medium text-[#1E293B]">
                      {selected.reportedByName}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Downtime Logged</p>
                    <p className="mt-0.5 font-medium text-[#1E293B] tabular-nums">
                      {formatDurationMinutes(selected.downtimeMinutes)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Assigned Technician</p>
                    <p className="mt-0.5 font-medium text-[#1E293B]">
                      {selected.assignedTechnicianName ?? "Unassigned"}
                    </p>
                  </div>
                </div>

                {selected.attachments.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                      Attachments ({selected.attachments.length})
                    </p>
                    <div className="space-y-1.5">
                      {selected.attachments.map((att) => (
                        <div
                          key={att.id}
                          className="rounded-lg border border-[#E2E8F0] px-3 py-2 text-xs text-[#1E293B]"
                        >
                          {att.name}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {canManage && (
                  <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
                    <div className="space-y-1.5">
                      <Label>Assign / Update Status</Label>
                      <Select
                        value={selected.status}
                        onValueChange={async (v) => {
                          const nextStatus = v as BreakdownStatus;
                          await updateBreakdownStatus(selected.id, nextStatus);
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="open">Open</SelectItem>
                          <SelectItem value="acknowledged">Acknowledged</SelectItem>
                          <SelectItem value="in_repair">In Repair</SelectItem>
                          <SelectItem value="resolved">Resolved (Restore Machine)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {user?.role === "supervisor" && technicians.length > 0 && (
                      <div className="space-y-1.5">
                        <Label>Assign Technician</Label>
                        <Select
                          value={selected.assignedTechnicianUid ?? ""}
                          onValueChange={async (uid) => {
                            const tech = technicians.find((t) => t.uid === uid);
                            if (!tech) return;
                            await updateBreakdownStatus(
                              selected.id,
                              selected.status === "open"
                                ? "acknowledged"
                                : selected.status,
                              tech
                            );
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select technician..." />
                          </SelectTrigger>
                          <SelectContent>
                            {technicians.map((t) => (
                              <SelectItem key={t.uid} value={t.uid}>
                                {t.name} ({t.department})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
