import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckCircle2, Plus, ShieldAlert } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { HandoverStatusBadge } from "@/components/shared/StatusBadge";
import { formatRelativeTime } from "@/lib/utils";
import type { ShiftName } from "@/types";

const SHIFTS: ShiftName[] = [
  "Shift A (06:00–14:00)",
  "Shift B (14:00–22:00)",
  "Shift C (22:00–06:00)",
];

export function ShiftHandoverPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { handovers, machines, submitHandover, updateHandoverStatus } = useData();

  const [newOpen, setNewOpen] = useState(searchParams.get("new") === "1");
  const [shiftName, setShiftName] = useState<ShiftName>(
    user?.shift ?? "Shift A (06:00–14:00)"
  );
  const [nextShiftName, setNextShiftName] = useState<ShiftName>(
    "Shift B (14:00–22:00)"
  );
  const [summary, setSummary] = useState("");
  const [unresolvedRaw, setUnresolvedRaw] = useState("");
  const [safetyNotes, setSafetyNotes] = useState("");
  const [flaggedMachineIds, setFlaggedMachineIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const canReview =
    user?.role === "supervisor" || user?.role === "technician";

  const toggleMachine = (id: string) => {
    setFlaggedMachineIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !summary.trim()) return;
    setSubmitting(true);
    try {
      await submitHandover({
        shiftName,
        nextShiftName,
        summary,
        unresolvedIssues: unresolvedRaw
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        flaggedMachineIds,
        safetyNotes,
        submittedBy: user,
      });
      setSummary("");
      setUnresolvedRaw("");
      setSafetyNotes("");
      setFlaggedMachineIds([]);
      setNewOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-sm text-[#64748B]">
          Structured shift-to-shift operational notes, LOTO tags, and unresolved equipment issues.
        </p>

        <Dialog open={newOpen} onOpenChange={setNewOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4" />
              Submit Shift Handover
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
            <DialogHeader>
              <DialogTitle>Log Shift Handover</DialogTitle>
              <DialogDescription>
                Summarize line status and highlight anything the incoming shift must watch.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Outgoing Shift</Label>
                  <Select
                    value={shiftName}
                    onValueChange={(v) => setShiftName(v as ShiftName)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SHIFTS.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Incoming Shift</Label>
                  <Select
                    value={nextShiftName}
                    onValueChange={(v) => setNextShiftName(v as ShiftName)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SHIFTS.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ho-summary">Shift Summary *</Label>
                <Textarea
                  id="ho-summary"
                  placeholder="Production run status, machine stops, temporary workarounds..."
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ho-issues">
                  Unresolved Issues (one per line)
                </Label>
                <Textarea
                  id="ho-issues"
                  placeholder="e.g. CNC-01 locked out awaiting seal&#10;PRS-02 running at reduced stroke rate"
                  value={unresolvedRaw}
                  onChange={(e) => setUnresolvedRaw(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Flagged Machines</Label>
                <div className="flex flex-wrap gap-2">
                  {machines.map((m) => {
                    const active = flaggedMachineIds.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleMachine(m.id)}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                          active
                            ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                            : "border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                        }`}
                      >
                        {m.code}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ho-safety">Safety / LOTO Notes (Optional)</Label>
                <Input
                  id="ho-safety"
                  placeholder="e.g. LOTO tag #L-409 active on CNC-01"
                  value={safetyNotes}
                  onChange={(e) => setSafetyNotes(e.target.value)}
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setNewOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Submitting..." : "Submit Handover"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Handover Cards */}
      <div className="space-y-4">
        {handovers.map((h) => {
          const flagged = machines.filter((m) =>
            h.flaggedMachineIds.includes(m.id)
          );
          return (
            <Card key={h.id}>
              <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0 pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">
                      {h.shiftName} → {h.nextShiftName}
                    </CardTitle>
                    <HandoverStatusBadge status={h.status} />
                  </div>
                  <CardDescription className="mt-1">
                    Submitted by {h.submittedByName} ({h.submittedByRole}) ·{" "}
                    {formatRelativeTime(h.submittedAt)}
                  </CardDescription>
                </div>

                {canReview && user && h.status !== "resolved" && (
                  <div className="flex gap-2">
                    {h.status === "open" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void updateHandoverStatus(
                            h.id,
                            "acknowledged",
                            user.name
                          )
                        }
                      >
                        Acknowledge
                      </Button>
                    )}
                    <Button
                      size="sm"
                      onClick={() =>
                        void updateHandoverStatus(h.id, "resolved", user.name)
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Mark Resolved
                    </Button>
                  </div>
                )}
              </CardHeader>

              <CardContent className="space-y-4">
                <p className="text-sm leading-relaxed text-[#1E293B]">
                  {h.summary}
                </p>

                {flagged.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-[#64748B]">
                      Flagged Machines:
                    </span>
                    {flagged.map((m) => (
                      <Badge key={m.id} variant="outline">
                        {m.code} — {m.name}
                      </Badge>
                    ))}
                  </div>
                )}

                {h.unresolvedIssues.length > 0 && (
                  <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB]/70 p-3.5 space-y-1.5">
                    <p className="text-xs font-semibold text-[#92400E]">
                      Unresolved Issues ({h.unresolvedIssues.length})
                    </p>
                    <ul className="list-disc space-y-1 pl-4 text-xs text-[#78350F]">
                      {h.unresolvedIssues.map((issue, idx) => (
                        <li key={idx}>{issue}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {h.safetyNotes && (
                  <div className="flex items-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2]/70 px-3.5 py-2.5 text-xs text-[#B91C1C]">
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    <span>
                      <strong className="font-semibold">Safety / LOTO:</strong>{" "}
                      {h.safetyNotes}
                    </span>
                  </div>
                )}

                {h.acknowledgedByName && (
                  <p className="text-xs text-[#64748B]">
                    Reviewed by {h.acknowledgedByName}
                    {h.acknowledgedAt
                      ? ` · ${formatRelativeTime(h.acknowledgedAt)}`
                      : ""}
                  </p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
