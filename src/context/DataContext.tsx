import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, isApiConfigured } from "@/services/api";
import { useAuth } from "@/context/AuthContext";
import type {
  ActivityEvent,
  BreakdownAttachment,
  BreakdownReport,
  BreakdownSeverity,
  BreakdownStatus,
  DailyInspection,
  FactorySettings,
  HandoverStatus,
  InspectionUploadPreview,
  InspectionUploadRow,
  Machine,
  MachineCriticality,
  MachineHealthSummary,
  MachineStatus,
  MaintenancePriority,
  MaintenanceTask,
  MaintenanceTaskStatus,
  PredictiveReport,
  SensorTrendPoint,
  ShiftHandover,
  ShiftName,
  TeamInvitation,
  UserProfile,
  UserRole,
  UserStatus,
} from "@/types";

const DEFAULT_SETTINGS: FactorySettings = {
  factoryName: "Factory Workspace",
  factoryCode: "PLANT-01",
  location: "",
  timezone: "Asia/Kolkata (IST)",
  repeatFaultThreshold: 3,
  repeatFaultWindowDays: 30,
  shiftASchedule: "06:00 – 14:00",
  shiftBSchedule: "14:00 – 22:00",
  shiftCSchedule: "22:00 – 06:00",
  autoFlagCriticalDowntimeMins: 60,
};

interface DataContextValue {
  users: UserProfile[];
  machines: Machine[];
  breakdowns: BreakdownReport[];
  tasks: MaintenanceTask[];
  inspections: DailyInspection[];
  predictiveOverview: MachineHealthSummary[];
  predictiveReports: PredictiveReport[];
  handovers: ShiftHandover[];
  invitations: TeamInvitation[];
  settings: FactorySettings;
  activities: ActivityEvent[];
  loading: boolean;
  loadError: string | null;
  isApiConfigured: boolean;

  refreshAll: () => Promise<void>;

  addMachine: (input: {
    code: string;
    name: string;
    line: string;
    category: string;
    manufacturer: string;
    criticality: MachineCriticality;
  }) => Promise<void>;
  updateMachine: (
    machineId: string,
    patch: Partial<Machine>
  ) => Promise<void>;
  updateMachineStatus: (machineId: string, status: MachineStatus) => Promise<void>;

  reportBreakdown: (input: {
    machineId: string;
    title: string;
    description: string;
    faultCategory: BreakdownReport["faultCategory"];
    severity: BreakdownSeverity;
    attachments?: BreakdownAttachment[];
  }) => Promise<BreakdownReport>;
  updateBreakdownStatus: (
    breakdownId: string,
    status: BreakdownStatus,
    assignedTech?: UserProfile
  ) => Promise<void>;

  createMaintenanceTask: (input: {
    machineId: string;
    breakdownId?: string;
    title: string;
    description: string;
    priority: MaintenancePriority;
    assignedToUid: string;
    dueDate: string;
    estimatedMinutes: number;
  }) => Promise<void>;
  updateMaintenanceTaskStatus: (
    taskId: string,
    status: MaintenanceTaskStatus,
    partsUsed?: string,
    actualMinutes?: number
  ) => Promise<void>;
  addMaintenanceNote: (taskId: string, text: string) => Promise<void>;

  submitInspection: (
    payload: Omit<
      DailyInspection,
      "id" | "machineCode" | "machineName" | "inspectorUid" | "inspectorName" | "createdAt"
    >
  ) => Promise<DailyInspection>;
  uploadInspectionFile: (file: File) => Promise<InspectionUploadPreview>;
  confirmInspectionUpload: (
    uploadId: string,
    rows: InspectionUploadRow[]
  ) => Promise<number>;

  fetchMachineTrends: (machineId: string) => Promise<SensorTrendPoint[]>;
  generatePredictiveReport: (machineId: string) => Promise<PredictiveReport>;

  submitHandover: (input: {
    shiftName: ShiftName;
    nextShiftName: ShiftName;
    summary: string;
    unresolvedIssues: string[];
    flaggedMachineIds: string[];
    safetyNotes?: string;
  }) => Promise<void>;
  updateHandoverStatus: (
    handoverId: string,
    status: HandoverStatus
  ) => Promise<void>;

  createInvitation: (input: {
    name: string;
    email: string;
    role: UserRole;
    department: string;
    shift: ShiftName;
  }) => Promise<TeamInvitation>;
  revokeInvitation: (inviteId: string) => Promise<void>;
  updateUserStatus: (uid: string, status: UserStatus) => Promise<void>;

  updateSettings: (next: FactorySettings) => Promise<void>;
}

const DataContext = createContext<DataContextValue | undefined>(undefined);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [breakdowns, setBreakdowns] = useState<BreakdownReport[]>([]);
  const [tasks, setTasks] = useState<MaintenanceTask[]>([]);
  const [inspections, setInspections] = useState<DailyInspection[]>([]);
  const [predictiveOverview, setPredictiveOverview] = useState<MachineHealthSummary[]>([]);
  const [predictiveReports, setPredictiveReports] = useState<PredictiveReport[]>([]);
  const [handovers, setHandovers] = useState<ShiftHandover[]>([]);
  const [invitations, setInvitations] = useState<TeamInvitation[]>([]);
  const [settings, setSettings] = useState<FactorySettings>(DEFAULT_SETTINGS);
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refreshAll = useCallback(async () => {
    if (!user || !isApiConfigured) return;
    setLoading(true);
    setLoadError(null);

    const isSupervisorOrMain =
      user.role === "supervisor" || user.role === "main_employee";

    const results = await Promise.allSettled([
      api.getMachines(),
      api.getBreakdowns(),
      api.getMaintenanceTasks(),
      api.getInspections(),
      api.getPredictiveOverview(),
      api.getPredictiveReports(),
      api.getHandovers(),
      api.getSettings(),
      api.getActivities(),
      isSupervisorOrMain ? api.getTeamMembers() : Promise.resolve([] as UserProfile[]),
      isSupervisorOrMain ? api.getInvitations() : Promise.resolve([] as TeamInvitation[]),
    ]);

    const [
      machinesRes,
      breakdownsRes,
      tasksRes,
      inspectionsRes,
      predOverviewRes,
      predReportsRes,
      handoversRes,
      settingsRes,
      activitiesRes,
      teamRes,
      invitesRes,
    ] = results;

    if (machinesRes.status === "fulfilled") setMachines(machinesRes.value);
    if (breakdownsRes.status === "fulfilled") setBreakdowns(breakdownsRes.value);
    if (tasksRes.status === "fulfilled") setTasks(tasksRes.value);
    if (inspectionsRes.status === "fulfilled") setInspections(inspectionsRes.value);
    if (predOverviewRes.status === "fulfilled")
      setPredictiveOverview(predOverviewRes.value);
    if (predReportsRes.status === "fulfilled")
      setPredictiveReports(predReportsRes.value);
    if (handoversRes.status === "fulfilled") setHandovers(handoversRes.value);
    if (settingsRes.status === "fulfilled") setSettings(settingsRes.value);
    if (activitiesRes.status === "fulfilled") setActivities(activitiesRes.value);
    if (teamRes.status === "fulfilled") setUsers(teamRes.value);
    if (invitesRes.status === "fulfilled") setInvitations(invitesRes.value);

    const failed = results.filter((r) => r.status === "rejected");
    if (failed.length === results.length) {
      const firstErr = failed[0] as PromiseRejectedResult;
      setLoadError(
        firstErr.reason instanceof Error
          ? firstErr.reason.message
          : "Unable to connect to the ShiftGuard backend."
      );
    }

    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (!user) {
      setUsers([]);
      setMachines([]);
      setBreakdowns([]);
      setTasks([]);
      setInspections([]);
      setPredictiveOverview([]);
      setPredictiveReports([]);
      setHandovers([]);
      setInvitations([]);
      setActivities([]);
      setLoadError(null);
      return;
    }
    void refreshAll();
  }, [user, refreshAll]);

  const addMachine: DataContextValue["addMachine"] = async (input) => {
    const created = await api.createMachine({
      code: input.code.toUpperCase().trim(),
      name: input.name.trim(),
      line: input.line.trim(),
      category: input.category.trim(),
      manufacturer: input.manufacturer.trim(),
      criticality: input.criticality,
    });
    setMachines((prev) => [created, ...prev]);
  };

  const updateMachine: DataContextValue["updateMachine"] = async (
    machineId,
    patch
  ) => {
    const updated = await api.updateMachine(machineId, patch);
    setMachines((prev) =>
      prev.map((m) => (m.id === machineId ? updated : m))
    );
  };

  const updateMachineStatus: DataContextValue["updateMachineStatus"] = async (
    machineId,
    status
  ) => {
    await updateMachine(machineId, { status });
  };

  const reportBreakdown: DataContextValue["reportBreakdown"] = async (input) => {
    const fd = new FormData();
    fd.append("machineId", input.machineId);
    fd.append("title", input.title.trim());
    fd.append("description", input.description.trim());
    fd.append("faultCategory", input.faultCategory);
    fd.append("severity", input.severity);
    for (const att of input.attachments ?? []) {
      if (att.file) fd.append("attachments", att.file);
    }
    const created = await api.createBreakdown(fd);
    setBreakdowns((prev) => [created, ...prev]);
    void refreshAll();
    return created;
  };

  const updateBreakdownStatus: DataContextValue["updateBreakdownStatus"] = async (
    breakdownId,
    status,
    assignedTech
  ) => {
    const updated = await api.updateBreakdown(breakdownId, {
      status,
      ...(assignedTech ? { assignedTechnicianUid: assignedTech.uid } : {}),
    });
    setBreakdowns((prev) =>
      prev.map((b) => (b.id === breakdownId ? updated : b))
    );
    void refreshAll();
  };

  const createMaintenanceTask: DataContextValue["createMaintenanceTask"] = async (
    input
  ) => {
    const created = await api.createMaintenanceTask(input);
    setTasks((prev) => [created, ...prev]);
  };

  const updateMaintenanceTaskStatus: DataContextValue["updateMaintenanceTaskStatus"] =
    async (taskId, status, partsUsed, actualMinutes) => {
      const updated = await api.updateMaintenanceTask(taskId, {
        status,
        partsUsed,
        actualMinutes,
      });
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    };

  const addMaintenanceNote: DataContextValue["addMaintenanceNote"] = async (
    taskId,
    text
  ) => {
    if (!text.trim()) return;
    const updated = await api.addMaintenanceNote(taskId, text.trim());
    setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
  };

  const submitInspection: DataContextValue["submitInspection"] = async (
    payload
  ) => {
    const created = await api.submitInspection(payload);
    setInspections((prev) => [created, ...prev]);
    void refreshAll();
    return created;
  };

  const uploadInspectionFile: DataContextValue["uploadInspectionFile"] = async (
    file
  ) => {
    return api.uploadInspectionFile(file);
  };

  const confirmInspectionUpload: DataContextValue["confirmInspectionUpload"] =
    async (uploadId, rows) => {
      const res = await api.confirmInspectionUpload(uploadId, rows);
      setInspections((prev) => [...res.inspections, ...prev]);
      void refreshAll();
      return res.insertedCount;
    };

  const fetchMachineTrends: DataContextValue["fetchMachineTrends"] = async (
    machineId
  ) => {
    return api.getMachineTrends(machineId);
  };

  const generatePredictiveReport: DataContextValue["generatePredictiveReport"] =
    async (machineId) => {
      const report = await api.generatePredictiveReport(machineId);
      setPredictiveReports((prev) => [report, ...prev]);
      return report;
    };

  const submitHandover: DataContextValue["submitHandover"] = async (input) => {
    const created = await api.submitHandover({
      shiftName: input.shiftName,
      nextShiftName: input.nextShiftName,
      summary: input.summary.trim(),
      unresolvedIssues: input.unresolvedIssues.filter((i) => i.trim().length > 0),
      flaggedMachineIds: input.flaggedMachineIds,
      safetyNotes: input.safetyNotes?.trim() || undefined,
    });
    setHandovers((prev) => [created, ...prev]);
  };

  const updateHandoverStatus: DataContextValue["updateHandoverStatus"] = async (
    handoverId,
    status
  ) => {
    const updated = await api.updateHandoverStatus(handoverId, status);
    setHandovers((prev) =>
      prev.map((h) => (h.id === handoverId ? updated : h))
    );
  };

  const createInvitation: DataContextValue["createInvitation"] = async (input) => {
    const created = await api.createInvitation({
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      role: input.role,
      department: input.department.trim(),
      shift: input.shift,
    });
    setInvitations((prev) => [created, ...prev]);
    return created;
  };

  const revokeInvitation: DataContextValue["revokeInvitation"] = async (
    inviteId
  ) => {
    const updated = await api.revokeInvitation(inviteId);
    setInvitations((prev) =>
      prev.map((i) => (i.id === inviteId ? updated : i))
    );
  };

  const updateUserStatus: DataContextValue["updateUserStatus"] = async (
    uid,
    status
  ) => {
    const updated = await api.updateTeamMemberStatus(uid, status);
    setUsers((prev) => prev.map((u) => (u.uid === uid ? updated : u)));
  };

  const updateSettings: DataContextValue["updateSettings"] = async (next) => {
    const updated = await api.updateSettings(next);
    setSettings(updated);
  };

  return (
    <DataContext.Provider
      value={{
        users,
        machines,
        breakdowns,
        tasks,
        inspections,
        predictiveOverview,
        predictiveReports,
        handovers,
        invitations,
        settings,
        activities,
        loading,
        loadError,
        isApiConfigured,
        refreshAll,
        addMachine,
        updateMachine,
        updateMachineStatus,
        reportBreakdown,
        updateBreakdownStatus,
        createMaintenanceTask,
        updateMaintenanceTaskStatus,
        addMaintenanceNote,
        submitInspection,
        uploadInspectionFile,
        confirmInspectionUpload,
        fetchMachineTrends,
        generatePredictiveReport,
        submitHandover,
        updateHandoverStatus,
        createInvitation,
        revokeInvitation,
        updateUserStatus,
        updateSettings,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) {
    throw new Error("useData must be used within a DataProvider");
  }
  return ctx;
}
