import React, { useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Search } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AnimatedContent } from "@/components/ui/animated-content";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  CriticalityBadge,
  MachineStatusBadge,
} from "@/components/shared/StatusBadge";
import { formatDurationMinutes, formatRelativeTime } from "@/lib/utils";
import type { MachineCriticality, MachineStatus } from "@/types";

export function MachinesPage() {
  const { user } = useAuth();
  const { machines, breakdowns, addMachine, updateMachine, updateMachineStatus } = useData();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedMachineId, setSelectedMachineId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editLine, setEditLine] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editManufacturer, setEditManufacturer] = useState("");
  const [editSaving, setEditSaving] = useState(false);

  // Add machine form state
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [line, setLine] = useState("");
  const [category, setCategory] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [criticality, setCriticality] = useState<MachineCriticality>("medium");
  const [saving, setSaving] = useState(false);

  const isSupervisor =
    user?.role === "supervisor" || user?.role === "main_employee";

  const filtered = useMemo(() => {
    return machines.filter((m) => {
      const matchesQuery =
        !query.trim() ||
        m.code.toLowerCase().includes(query.toLowerCase()) ||
        m.name.toLowerCase().includes(query.toLowerCase()) ||
        m.line.toLowerCase().includes(query.toLowerCase());
      const matchesStatus = statusFilter === "all" || m.status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [machines, query, statusFilter]);

  const selectedMachine = useMemo(
    () => machines.find((m) => m.id === selectedMachineId) ?? null,
    [machines, selectedMachineId]
  );

  useEffect(() => {
    if (selectedMachine) {
      setEditName(selectedMachine.name);
      setEditLine(selectedMachine.line);
      setEditCategory(selectedMachine.category);
      setEditManufacturer(selectedMachine.manufacturer);
      setEditing(false);
    }
  }, [selectedMachine]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMachine) return;
    setEditSaving(true);
    try {
      await updateMachine(selectedMachine.id, {
        name: editName.trim(),
        line: editLine.trim(),
        category: editCategory.trim(),
        manufacturer: editManufacturer.trim(),
      });
      setEditing(false);
    } finally {
      setEditSaving(false);
    }
  };

  const machineHistory = useMemo(() => {
    if (!selectedMachine) return [];
    return breakdowns.filter((b) => b.machineId === selectedMachine.id);
  }, [breakdowns, selectedMachine]);

  const handleAddMachine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim() || !line.trim()) return;
    setFormError(null);
    setSaving(true);
    try {
      await addMachine({
        code,
        name,
        line,
        category: category || "General Equipment",
        manufacturer: manufacturer || "OEM",
        criticality,
      });
      setCode("");
      setName("");
      setLine("");
      setCategory("");
      setManufacturer("");
      setCriticality("medium");
      setAddOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to register machine.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#71717A]" />
            <Input
              placeholder="Search machine code, name, line..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Filter status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Machines</SelectItem>
              <SelectItem value="running">Working</SelectItem>
              <SelectItem value="down">Stopped</SelectItem>
              <SelectItem value="maintenance">Being Repaired</SelectItem>
              <SelectItem value="idle">Not in Use</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isSupervisor && (
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" />
                Add Machine
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Machine</DialogTitle>
                <DialogDescription>
                  Add a machine to your factory floor list.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleAddMachine} className="space-y-4">
                {formError && (
                  <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/15 p-2.5 text-xs text-[#F87171]">
                    {formError}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="m-code">Asset Code *</Label>
                    <Input
                      id="m-code"
                      placeholder="e.g. CNC-07"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="m-crit">Criticality</Label>
                    <Select
                      value={criticality}
                      onValueChange={(v) =>
                        setCriticality(v as MachineCriticality)
                      }
                    >
                      <SelectTrigger id="m-crit">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="high">High Criticality</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="low">Low</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="m-name">Machine Name *</Label>
                  <Input
                    id="m-name"
                    placeholder="e.g. Mazak Quick Turn 250"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="m-line">Production Line / Area *</Label>
                  <Input
                    id="m-line"
                    placeholder="e.g. Line 1 — Precision Machining"
                    value={line}
                    onChange={(e) => setLine(e.target.value)}
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="m-cat">Category</Label>
                    <Input
                      id="m-cat"
                      placeholder="e.g. CNC Lathe"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="m-mfg">Manufacturer</Label>
                    <Input
                      id="m-mfg"
                      placeholder="e.g. Mazak"
                      value={manufacturer}
                      onChange={(e) => setManufacturer(e.target.value)}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setAddOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving ? "Saving..." : "Register Machine"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Equipment Data Table */}
      <AnimatedContent trigger="mount" distance={20} duration={0.55}>
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.09] bg-[#18181B] text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  <th className="px-5 py-3.5">Code</th>
                  <th className="px-5 py-3.5">Machine & Line</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Effect on Production</th>
                  <th className="px-5 py-3.5 text-right">Working Time (30d)</th>
                  <th className="px-5 py-3.5 text-right">Breakdowns (30d)</th>
                  <th className="px-5 py-3.5 text-right">Downtime (30d)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07]">
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-5 py-12 text-center text-sm text-[#71717A]"
                    >
                      {machines.length === 0 ? (
                        <div className="flex flex-col items-center gap-3">
                          <p className="text-[#A1A1AA]">No machines added yet.</p>
                          {isSupervisor && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => setAddOpen(true)}
                            >
                              <Plus className="h-4 w-4" />
                              Add your first machine
                            </Button>
                          )}
                        </div>
                      ) : (
                        "No machines match your current filter."
                      )}
                    </td>
                  </tr>
                ) : (
                  filtered.map((m) => (
                    <tr
                      key={m.id}
                      onClick={() => setSelectedMachineId(m.id)}
                      className="cursor-pointer transition-colors hover:bg-[#18181B]"
                    >
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#A855F7]">
                        {m.code}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-[#FAFAFA]">{m.name}</p>
                        <p className="text-xs text-[#A1A1AA]">{m.line}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <MachineStatusBadge status={m.status} />
                      </td>
                      <td className="px-5 py-3.5">
                        <CriticalityBadge level={m.criticality} />
                      </td>
                      <td className="px-5 py-3.5 text-right font-medium tabular-nums text-[#FAFAFA]">
                        {m.uptimePercent.toFixed(1)}%
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-[#A1A1AA]">
                        {m.totalBreakdowns30d}
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-[#A1A1AA]">
                        {formatDurationMinutes(m.totalDowntimeMins30d)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
      </AnimatedContent>

      {/* Machine Detail & Breakdown History Sheet */}
      <Sheet
        open={Boolean(selectedMachine)}
        onOpenChange={(open) => !open && setSelectedMachineId(null)}
      >
        <SheetContent className="overflow-y-auto">
          {selectedMachine && (
            <div className="flex flex-col">
              <SheetHeader>
                <div className="flex items-center gap-2 pr-6">
                  <span className="font-mono text-xs font-bold text-[#A855F7]">
                    {selectedMachine.code}
                  </span>
                  <MachineStatusBadge status={selectedMachine.status} />
                </div>
                <SheetTitle>{selectedMachine.name}</SheetTitle>
                <SheetDescription>{selectedMachine.line}</SheetDescription>
              </SheetHeader>

              <div className="space-y-6 p-6">
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/[0.09] bg-[#18181B] p-4 text-xs">
                  <div>
                    <p className="text-[#71717A]">Manufacturer</p>
                    <p className="mt-0.5 font-medium text-[#FAFAFA]">
                      {selectedMachine.manufacturer}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#71717A]">Category</p>
                    <p className="mt-0.5 font-medium text-[#FAFAFA]">
                      {selectedMachine.category}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#71717A]">Last Maintenance</p>
                    <p className="mt-0.5 font-medium text-[#FAFAFA]">
                      {selectedMachine.lastMaintenanceDate}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#71717A]">30d Uptime</p>
                    <p className="mt-0.5 font-medium text-[#FAFAFA] tabular-nums">
                      {selectedMachine.uptimePercent.toFixed(1)}%
                    </p>
                  </div>
                </div>

                {isSupervisor && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <Label>Machine Controls</Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setEditing((v) => !v)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        {editing ? "Cancel Edit" : "Edit Machine"}
                      </Button>
                    </div>

                    {editing && (
                      <form
                        onSubmit={handleSaveEdit}
                        className="space-y-3 rounded-xl border border-white/[0.09] bg-[#18181B] p-4"
                      >
                        <div className="space-y-1">
                          <Label htmlFor="edit-name">Machine Name</Label>
                          <Input
                            id="edit-name"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            required
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="edit-line">Production Line</Label>
                          <Input
                            id="edit-line"
                            value={editLine}
                            onChange={(e) => setEditLine(e.target.value)}
                            required
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <Label htmlFor="edit-cat">Category</Label>
                            <Input
                              id="edit-cat"
                              value={editCategory}
                              onChange={(e) => setEditCategory(e.target.value)}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor="edit-mfg">Manufacturer</Label>
                            <Input
                              id="edit-mfg"
                              value={editManufacturer}
                              onChange={(e) =>
                                setEditManufacturer(e.target.value)
                              }
                            />
                          </div>
                        </div>
                        <Button type="submit" size="sm" disabled={editSaving}>
                          {editSaving ? "Saving..." : "Save Changes"}
                        </Button>
                      </form>
                    )}

                    <div className="space-y-2">
                      <Label>Update Machine Status</Label>
                      <Select
                        value={selectedMachine.status}
                        onValueChange={async (v) => {
                          const nextStatus = v as MachineStatus;
                          await updateMachineStatus(
                            selectedMachine.id,
                            nextStatus
                          );
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="running">Running</SelectItem>
                          <SelectItem value="down">Down</SelectItem>
                          <SelectItem value="maintenance">
                            In Maintenance
                          </SelectItem>
                          <SelectItem value="idle">Idle</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-[#FAFAFA]">
                    Breakdown History ({machineHistory.length})
                  </h4>
                  {machineHistory.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-white/[0.12] p-4 text-center text-xs text-[#71717A]">
                      No breakdowns recorded for this machine.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {machineHistory.map((b) => (
                        <div
                          key={b.id}
                          className="rounded-lg border border-white/[0.09] bg-[#18181B] p-3.5 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-semibold text-[#A1A1AA]">
                              {b.ticketNumber}
                            </span>
                            <BreakdownStatusBadge status={b.status} />
                          </div>
                          <p className="text-sm font-medium text-[#FAFAFA]">
                            {b.title}
                          </p>
                          <p className="text-xs text-[#A1A1AA]">
                            {b.faultCategory} · {formatRelativeTime(b.reportedAt)} ·{" "}
                            {formatDurationMinutes(b.downtimeMinutes)} downtime
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
