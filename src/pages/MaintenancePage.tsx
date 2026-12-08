import React, { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Search, Wrench } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AnimatedContent } from "@/components/ui/animated-content";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { PriorityBadge, TaskStatusBadge } from "@/components/shared/StatusBadge";
import { formatDurationMinutes, formatRelativeTime } from "@/lib/utils";
import type {
  MaintenancePriority,
  MaintenanceTask,
  MaintenanceTaskStatus,
} from "@/types";

export function MaintenancePage() {
  const { user } = useAuth();
  const {
    tasks,
    machines,
    users,
    createMaintenanceTask,
    updateMaintenanceTaskStatus,
    addMaintenanceNote,
  } = useData();

  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState(
    searchParams.get("status") ?? "all"
  );
  const [onlyMine, setOnlyMine] = useState(user?.role === "technician");
  const [selectedTask, setSelectedTask] = useState<MaintenanceTask | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  // Create task form
  const [machineId, setMachineId] = useState(machines[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<MaintenancePriority>("high");
  const [assignedToUid, setAssignedToUid] = useState("");
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [estimatedMinutes, setEstimatedMinutes] = useState("60");

  // Repair note & parts state
  const [noteText, setNoteText] = useState("");
  const [partsUsed, setPartsUsed] = useState("");

  const isSupervisor =
    user?.role === "supervisor" || user?.role === "main_employee";
  const technicians = users.filter(
    (u) => u.role === "technician" && u.status === "active"
  );

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (onlyMine && user && t.assignedToUid !== user.uid) return false;
      if (statusFilter === "active" && t.status === "completed") return false;
      if (statusFilter !== "all" && statusFilter !== "active" && t.status !== statusFilter)
        return false;
      if (
        query.trim() &&
        !t.taskCode.toLowerCase().includes(query.toLowerCase()) &&
        !t.machineCode.toLowerCase().includes(query.toLowerCase()) &&
        !t.title.toLowerCase().includes(query.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [tasks, onlyMine, user, statusFilter, query]);

  const liveSelectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTask?.id) ?? selectedTask,
    [tasks, selectedTask]
  );

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !machineId || !title.trim()) return;
    const targetTechUid = assignedToUid || technicians[0]?.uid;
    if (!targetTechUid) return;

    await createMaintenanceTask({
      machineId,
      title,
      description,
      priority,
      assignedToUid: targetTechUid,
      dueDate,
      estimatedMinutes: Number(estimatedMinutes) || 60,
    });
    setTitle("");
    setDescription("");
    setCreateOpen(false);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !liveSelectedTask || !noteText.trim()) return;
    await addMaintenanceNote(liveSelectedTask.id, noteText);
    setNoteText("");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#71717A]" />
            <Input
              placeholder="Search task code, machine, title..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Repair Tasks</SelectItem>
              <SelectItem value="active">Open Tasks</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="in_progress">Working On It</SelectItem>
              <SelectItem value="awaiting_parts">Waiting for Parts</SelectItem>
              <SelectItem value="completed">Done</SelectItem>
            </SelectContent>
          </Select>
          {user?.role === "technician" && (
            <Button
              variant={onlyMine ? "default" : "outline"}
              size="sm"
              onClick={() => setOnlyMine((v) => !v)}
            >
              {onlyMine ? "Showing: My Tasks" : "Showing: All Factory Tasks"}
            </Button>
          )}
        </div>

        {isSupervisor && (
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" />
                Add Repair Task
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>Add Repair Task</DialogTitle>
                <DialogDescription>
                  Assign a repair or scheduled check to a technician.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateTask} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Machine *</Label>
                    <Select value={machineId} onValueChange={setMachineId}>
                      <SelectTrigger>
                        <SelectValue />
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
                    <Label>Assign Technician *</Label>
                    <Select
                      value={assignedToUid || technicians[0]?.uid || ""}
                      onValueChange={setAssignedToUid}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {technicians.map((t) => (
                          <SelectItem key={t.uid} value={t.uid}>
                            {t.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="t-title">Task Title *</Label>
                  <Input
                    id="t-title"
                    placeholder="e.g. Inspect hydraulic manifold & replace seals"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="t-desc">Work Instructions</Label>
                  <Textarea
                    id="t-desc"
                    placeholder="Specific checks, LOTO requirements, or spare part numbers..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label>Priority</Label>
                    <Select
                      value={priority}
                      onValueChange={(v) => setPriority(v as MaintenancePriority)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="urgent">Urgent</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="normal">Normal</SelectItem>
                        <SelectItem value="low">Low</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="t-due">Due Date</Label>
                    <Input
                      id="t-due"
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="t-est">Est. Mins</Label>
                    <Input
                      id="t-est"
                      type="number"
                      min={10}
                      value={estimatedMinutes}
                      onChange={(e) => setEstimatedMinutes(e.target.value)}
                    />
                  </div>
                </div>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCreateOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">Assign Task</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Tasks Table */}
      <AnimatedContent trigger="mount" distance={20} duration={0.55}>
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.09] bg-[#18181B] text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  <th className="px-5 py-3.5">Task</th>
                  <th className="px-5 py-3.5">Machine & Scope</th>
                  <th className="px-5 py-3.5">Priority</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Assigned To</th>
                  <th className="px-5 py-3.5 text-right">Due Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07]">
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-12 text-center text-sm text-[#71717A]"
                    >
                      {tasks.length === 0 ? (
                        <div className="flex flex-col items-center gap-3">
                          <p className="text-[#A1A1AA]">
                            No maintenance tasks assigned yet.
                          </p>
                          {isSupervisor && machines.length > 0 && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => setCreateOpen(true)}
                            >
                              <Plus className="h-4 w-4" />
                              Assign first task
                            </Button>
                          )}
                        </div>
                      ) : (
                        "No repair tasks match your filter."
                      )}
                    </td>
                  </tr>
                ) : (
                  filtered.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => {
                        setSelectedTask(t);
                        setPartsUsed(t.partsUsed ?? "");
                      }}
                      className="cursor-pointer transition-colors hover:bg-[#18181B]"
                    >
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#A1A1AA]">
                        {t.taskCode}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="text-xs font-semibold text-[#A855F7]">
                          {t.machineCode}
                        </span>
                        <p className="mt-0.5 font-medium text-[#FAFAFA]">
                          {t.title}
                        </p>
                        <p className="text-xs text-[#A1A1AA]">
                          Est. {formatDurationMinutes(t.estimatedMinutes)} ·{" "}
                          {t.notes.length} note(s)
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <PriorityBadge priority={t.priority} />
                      </td>
                      <td className="px-5 py-3.5">
                        <TaskStatusBadge status={t.status} />
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#E4E4E7]">
                        {t.assignedToName}
                      </td>
                      <td className="px-5 py-3.5 text-right text-xs text-[#A1A1AA] tabular-nums">
                        {t.dueDate}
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

      {/* Task Detail & Repair Notes Sheet */}
      <Sheet
        open={Boolean(liveSelectedTask)}
        onOpenChange={(open) => !open && setSelectedTask(null)}
      >
        <SheetContent className="overflow-y-auto">
          {liveSelectedTask && (
            <div className="flex flex-col">
              <SheetHeader>
                <div className="flex items-center gap-2 pr-6">
                  <span className="font-mono text-xs font-bold text-[#A1A1AA]">
                    {liveSelectedTask.taskCode}
                  </span>
                  <PriorityBadge priority={liveSelectedTask.priority} />
                  <TaskStatusBadge status={liveSelectedTask.status} />
                </div>
                <SheetTitle>{liveSelectedTask.title}</SheetTitle>
                <SheetDescription>
                  {liveSelectedTask.machineCode} — {liveSelectedTask.machineName}
                </SheetDescription>
              </SheetHeader>

              <div className="space-y-5 p-6">
                <div className="rounded-lg border border-white/[0.09] bg-[#18181B] p-3.5 text-sm text-[#FAFAFA]">
                  {liveSelectedTask.description || "No detailed instructions."}
                </div>

                <div className="space-y-3 border-b border-white/[0.09] pb-5">
                  <div className="space-y-1.5">
                    <Label>Repair Status</Label>
                    <Select
                      value={liveSelectedTask.status}
                      onValueChange={async (v) => {
                        await updateMaintenanceTaskStatus(
                          liveSelectedTask.id,
                          v as MaintenanceTaskStatus,
                          partsUsed
                        );
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="awaiting_parts">Awaiting Parts</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="parts-used">Parts / Consumables Used</Label>
                    <div className="flex gap-2">
                      <Input
                        id="parts-used"
                        placeholder="e.g. SKF Bearing #6205, 2L Hydraulic Oil"
                        value={partsUsed}
                        onChange={(e) => setPartsUsed(e.target.value)}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void updateMaintenanceTaskStatus(
                            liveSelectedTask.id,
                            liveSelectedTask.status,
                            partsUsed
                          )
                        }
                      >
                        Save
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Repair Notes Log */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Wrench className="h-4 w-4 text-[#A855F7]" />
                    <h4 className="text-sm font-semibold text-[#FAFAFA]">
                      Repair Notes ({liveSelectedTask.notes.length})
                    </h4>
                  </div>

                  <div className="space-y-2.5">
                    {liveSelectedTask.notes.length === 0 ? (
                      <p className="text-xs text-[#71717A]">
                        No technician notes added yet.
                      </p>
                    ) : (
                      liveSelectedTask.notes.map((n) => (
                        <div
                          key={n.id}
                          className="rounded-lg border border-white/[0.09] bg-[#18181B] p-3 space-y-1"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-[#FAFAFA]">
                              {n.authorName}
                            </span>
                            <span className="text-[#71717A]">
                              {formatRelativeTime(n.createdAt)}
                            </span>
                          </div>
                          <p className="text-xs text-[#A1A1AA]">{n.text}</p>
                        </div>
                      ))
                    )}
                  </div>

                  <form onSubmit={handleAddNote} className="space-y-2 pt-2">
                    <Textarea
                      placeholder="Add inspection finding or repair update..."
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      className="min-h-[72px]"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      disabled={!noteText.trim()}
                    >
                      Add Repair Note
                    </Button>
                  </form>
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
