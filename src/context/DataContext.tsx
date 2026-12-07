import React, { createContext, useContext, useEffect, useState } from "react";
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import {
  db,
  functions,
  isDemoAllowed,
  isFirebaseConfigured,
  storage,
} from "@/services/firebase";
import {
  DEMO_ACTIVITIES,
  DEMO_BREAKDOWNS,
  DEMO_HANDOVERS,
  DEMO_INVITATIONS,
  DEMO_MACHINES,
  DEMO_SETTINGS,
  DEMO_TASKS,
  DEMO_USERS,
} from "@/data/demoData";
import type {
  ActivityEvent,
  BreakdownAttachment,
  BreakdownReport,
  BreakdownSeverity,
  BreakdownStatus,
  FactorySettings,
  HandoverStatus,
  Machine,
  MachineCriticality,
  MachineStatus,
  MaintenancePriority,
  MaintenanceTask,
  MaintenanceTaskStatus,
  ShiftHandover,
  ShiftName,
  TeamInvitation,
  UserProfile,
  UserRole,
  UserStatus,
} from "@/types";

const STORAGE_KEYS = {
  users: "shiftguard_demo_users",
  machines: "shiftguard_demo_machines",
  breakdowns: "shiftguard_demo_breakdowns",
  tasks: "shiftguard_demo_tasks",
  handovers: "shiftguard_demo_handovers",
  invitations: "shiftguard_demo_invitations",
  settings: "shiftguard_demo_settings",
  activities: "shiftguard_demo_activities",
};

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

interface DataContextValue {
  users: UserProfile[];
  machines: Machine[];
  breakdowns: BreakdownReport[];
  tasks: MaintenanceTask[];
  handovers: ShiftHandover[];
  invitations: TeamInvitation[];
  settings: FactorySettings;
  activities: ActivityEvent[];
  loading: boolean;
  isDemoMode: boolean;

  addMachine: (input: {
    code: string;
    name: string;
    line: string;
    category: string;
    manufacturer: string;
    criticality: MachineCriticality;
  }) => Promise<void>;
  updateMachineStatus: (machineId: string, status: MachineStatus) => Promise<void>;

  reportBreakdown: (input: {
    machineId: string;
    title: string;
    description: string;
    faultCategory: BreakdownReport["faultCategory"];
    severity: BreakdownSeverity;
    reportedBy: UserProfile;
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
    createdByName: string;
  }) => Promise<void>;
  updateMaintenanceTaskStatus: (
    taskId: string,
    status: MaintenanceTaskStatus,
    partsUsed?: string,
    actualMinutes?: number
  ) => Promise<void>;
  addMaintenanceNote: (
    taskId: string,
    author: UserProfile,
    text: string
  ) => Promise<void>;

  submitHandover: (input: {
    shiftName: ShiftName;
    nextShiftName: ShiftName;
    summary: string;
    unresolvedIssues: string[];
    flaggedMachineIds: string[];
    safetyNotes?: string;
    submittedBy: UserProfile;
  }) => Promise<void>;
  updateHandoverStatus: (
    handoverId: string,
    status: HandoverStatus,
    actorName: string
  ) => Promise<void>;

  createInvitation: (input: {
    name: string;
    email: string;
    role: UserRole;
    department: string;
    shift: ShiftName;
    invitedByName: string;
  }) => Promise<TeamInvitation>;
  revokeInvitation: (inviteId: string) => Promise<void>;
  acceptInvitation: (
    token: string,
    name: string,
    password: string
  ) => Promise<UserProfile>;
  updateUserStatus: (uid: string, status: UserStatus) => Promise<void>;

  updateSettings: (next: FactorySettings) => Promise<void>;
  resetDemoData: () => void;
}

const DataContext = createContext<DataContextValue | undefined>(undefined);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [users, setUsers] = useState<UserProfile[]>(() =>
    isFirebaseConfigured ? [] : isDemoAllowed ? loadStored(STORAGE_KEYS.users, DEMO_USERS) : []
  );
  const [machines, setMachines] = useState<Machine[]>(() =>
    isFirebaseConfigured ? [] : isDemoAllowed ? loadStored(STORAGE_KEYS.machines, DEMO_MACHINES) : []
  );
  const [breakdowns, setBreakdowns] = useState<BreakdownReport[]>(() =>
    isFirebaseConfigured ? [] : isDemoAllowed ? loadStored(STORAGE_KEYS.breakdowns, DEMO_BREAKDOWNS) : []
  );
  const [tasks, setTasks] = useState<MaintenanceTask[]>(() =>
    isFirebaseConfigured ? [] : isDemoAllowed ? loadStored(STORAGE_KEYS.tasks, DEMO_TASKS) : []
  );
  const [handovers, setHandovers] = useState<ShiftHandover[]>(() =>
    isFirebaseConfigured ? [] : isDemoAllowed ? loadStored(STORAGE_KEYS.handovers, DEMO_HANDOVERS) : []
  );
  const [invitations, setInvitations] = useState<TeamInvitation[]>(() =>
    isFirebaseConfigured ? [] : isDemoAllowed ? loadStored(STORAGE_KEYS.invitations, DEMO_INVITATIONS) : []
  );
  const [settings, setSettings] = useState<FactorySettings>(() =>
    isFirebaseConfigured ? DEMO_SETTINGS : isDemoAllowed ? loadStored(STORAGE_KEYS.settings, DEMO_SETTINGS) : DEMO_SETTINGS
  );
  const [activities, setActivities] = useState<ActivityEvent[]>(() =>
    isFirebaseConfigured ? [] : isDemoAllowed ? loadStored(STORAGE_KEYS.activities, DEMO_ACTIVITIES) : []
  );
  const [loading, setLoading] = useState(isFirebaseConfigured);

  // Persist local demo state only when in allowed Demo Mode
  useEffect(() => {
    if (isFirebaseConfigured || !isDemoAllowed) return;
    localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
    localStorage.setItem(STORAGE_KEYS.machines, JSON.stringify(machines));
    localStorage.setItem(STORAGE_KEYS.breakdowns, JSON.stringify(breakdowns));
    localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks));
    localStorage.setItem(STORAGE_KEYS.handovers, JSON.stringify(handovers));
    localStorage.setItem(STORAGE_KEYS.invitations, JSON.stringify(invitations));
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    localStorage.setItem(STORAGE_KEYS.activities, JSON.stringify(activities));
  }, [users, machines, breakdowns, tasks, handovers, invitations, settings, activities]);

  // Firestore real-time subscriptions when configured
  useEffect(() => {
    if (!isFirebaseConfigured || !db) return;
    const unsubs = [
      onSnapshot(collection(db, "machines"), (snap) => {
        setMachines(snap.docs.map((d) => ({ ...(d.data() as Machine), id: d.id })));
        setLoading(false);
      }),
      onSnapshot(collection(db, "breakdowns"), (snap) => {
        const list = snap.docs.map((d) => ({
          ...(d.data() as BreakdownReport),
          id: d.id,
        }));
        list.sort((a, b) => b.reportedAt.localeCompare(a.reportedAt));
        setBreakdowns(list);
      }),
      onSnapshot(collection(db, "maintenanceTasks"), (snap) => {
        const list = snap.docs.map((d) => ({
          ...(d.data() as MaintenanceTask),
          id: d.id,
        }));
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setTasks(list);
      }),
      onSnapshot(collection(db, "shiftHandovers"), (snap) => {
        const list = snap.docs.map((d) => ({
          ...(d.data() as ShiftHandover),
          id: d.id,
        }));
        list.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
        setHandovers(list);
      }),
      onSnapshot(collection(db, "users"), (snap) => {
        setUsers(
          snap.docs.map((d) => ({ ...(d.data() as UserProfile), uid: d.id }))
        );
      }),
      onSnapshot(collection(db, "invitations"), (snap) => {
        setInvitations(
          snap.docs.map((d) => ({ ...(d.data() as TeamInvitation), id: d.id }))
        );
      }),
      onSnapshot(doc(db, "settings", "workspace"), (snap) => {
        if (snap.exists()) {
          setSettings(snap.data() as FactorySettings);
        }
      }),
      onSnapshot(
        query(collection(db, "activities"), orderBy("timestamp", "desc"), limit(25)),
        (snap) => {
          setActivities(
            snap.docs.map((d) => ({ ...(d.data() as ActivityEvent), id: d.id }))
          );
        }
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  const pushActivity = async (event: Omit<ActivityEvent, "id" | "timestamp">) => {
    const timestamp = new Date().toISOString();
    if (isFirebaseConfigured && db) {
      const refDoc = doc(collection(db, "activities"));
      const newEvent: ActivityEvent = { ...event, id: refDoc.id, timestamp };
      await setDoc(refDoc, newEvent);
    } else {
      const newEvent: ActivityEvent = {
        ...event,
        id: `act-${Date.now()}`,
        timestamp,
      };
      setActivities((prev) => [newEvent, ...prev].slice(0, 25));
    }
  };

  const addMachine: DataContextValue["addMachine"] = async (input) => {
    const normalizedCode = input.code.toUpperCase().trim();
    if (machines.some((m) => m.code.toUpperCase() === normalizedCode)) {
      throw new Error(`Machine code ${normalizedCode} is already registered.`);
    }

    const refDoc = isFirebaseConfigured && db ? doc(collection(db, "machines")) : null;
    const newMachine: Machine = {
      id: refDoc ? refDoc.id : `mch-${Date.now()}`,
      code: normalizedCode,
      name: input.name.trim(),
      line: input.line.trim(),
      category: input.category.trim(),
      manufacturer: input.manufacturer.trim(),
      criticality: input.criticality,
      status: "running",
      lastMaintenanceDate: new Date().toISOString().slice(0, 10),
      uptimePercent: 100,
      totalBreakdowns30d: 0,
      totalDowntimeMins30d: 0,
    };

    if (isFirebaseConfigured && refDoc) {
      await setDoc(refDoc, newMachine);
    } else {
      setMachines((prev) => [newMachine, ...prev]);
    }
    await pushActivity({
      type: "machine",
      title: `Machine ${newMachine.code} registered`,
      description: `${newMachine.name} added to ${newMachine.line}`,
      actorName: "Supervisor",
      severity: "info",
    });
  };

  const updateMachineStatus: DataContextValue["updateMachineStatus"] = async (
    machineId,
    status
  ) => {
    if (isFirebaseConfigured && db) {
      await updateDoc(doc(db, "machines", machineId), { status });
    } else {
      setMachines((prev) =>
        prev.map((m) => (m.id === machineId ? { ...m, status } : m))
      );
    }
  };

  const reportBreakdown: DataContextValue["reportBreakdown"] = async (input) => {
    const machine = machines.find((m) => m.id === input.machineId);
    if (!machine) throw new Error("Selected machine not found.");

    const windowMs = settings.repeatFaultWindowDays * 24 * 60 * 60 * 1000;
    const recentSameMachine = breakdowns.filter(
      (b) =>
        b.machineId === machine.id &&
        Date.now() - new Date(b.reportedAt).getTime() <= windowMs
    );
    const repeatCount = recentSameMachine.length + 1;
    const isRepeatedFault = repeatCount >= settings.repeatFaultThreshold;

    const refDoc = isFirebaseConfigured && db ? doc(collection(db, "breakdowns")) : null;
    const breakdownId = refDoc ? refDoc.id : `brk-${Date.now()}`;

    // Upload attachments to Firebase Storage if configured; otherwise strip File objects
    const cleanAttachments: BreakdownAttachment[] = [];
    for (const att of input.attachments ?? []) {
      if (isFirebaseConfigured && storage && att.file) {
        const storageRef = ref(
          storage,
          `breakdowns/${breakdownId}/${att.id}-${att.name}`
        );
        await uploadBytes(storageRef, att.file);
        const downloadUrl = await getDownloadURL(storageRef);
        cleanAttachments.push({
          id: att.id,
          name: att.name,
          size: att.size,
          type: att.type,
          url: downloadUrl,
        });
      } else {
        cleanAttachments.push({
          id: att.id,
          name: att.name,
          size: att.size,
          type: att.type,
          url: att.url,
        });
      }
    }

    const newReport: BreakdownReport = {
      id: breakdownId,
      ticketNumber: `BD-2026-${String(420 + breakdowns.length).padStart(4, "0")}`,
      machineId: machine.id,
      machineCode: machine.code,
      machineName: machine.name,
      line: machine.line,
      title: input.title.trim(),
      description: input.description.trim(),
      faultCategory: input.faultCategory,
      severity: input.severity,
      status: "open",
      reportedByUid: input.reportedBy.uid,
      reportedByName: input.reportedBy.name,
      reportedAt: new Date().toISOString(),
      downtimeMinutes: 0,
      isRepeatedFault,
      repeatCount30d: repeatCount,
      attachments: cleanAttachments,
    };

    if (isFirebaseConfigured && db && refDoc) {
      await setDoc(refDoc, newReport);
      await updateDoc(doc(db, "machines", machine.id), {
        status: "down",
        totalBreakdowns30d: machine.totalBreakdowns30d + 1,
      });
    } else {
      setBreakdowns((prev) => [newReport, ...prev]);
      setMachines((prev) =>
        prev.map((m) =>
          m.id === machine.id
            ? {
                ...m,
                status: "down",
                totalBreakdowns30d: m.totalBreakdowns30d + 1,
              }
            : m
        )
      );
    }

    await pushActivity({
      type: "breakdown",
      title: `${input.severity.toUpperCase()} breakdown on ${machine.code}`,
      description: `${newReport.title}${
        isRepeatedFault ? ` (Repeated fault #${repeatCount})` : ""
      }`,
      actorName: input.reportedBy.name,
      severity: input.severity === "critical" ? "critical" : "warning",
    });

    return newReport;
  };

  const updateBreakdownStatus: DataContextValue["updateBreakdownStatus"] = async (
    breakdownId,
    status,
    assignedTech
  ) => {
    const target = breakdowns.find((b) => b.id === breakdownId);
    if (!target) return;

    const now = new Date().toISOString();
    const resolvedMinutes =
      status === "resolved"
        ? Math.max(
            15,
            Math.round(
              (Date.now() - new Date(target.reportedAt).getTime()) / 60000
            )
          )
        : target.downtimeMinutes;

    const patch: Partial<BreakdownReport> = {
      status,
      ...(status === "resolved"
        ? { resolvedAt: now, downtimeMinutes: resolvedMinutes }
        : {}),
      ...(assignedTech
        ? {
            assignedTechnicianUid: assignedTech.uid,
            assignedTechnicianName: assignedTech.name,
          }
        : {}),
    };

    const hasOtherUnresolvedOnMachine = breakdowns.some(
      (b) =>
        b.id !== breakdownId &&
        b.machineId === target.machineId &&
        b.status !== "resolved"
    );

    if (isFirebaseConfigured && db) {
      await updateDoc(doc(db, "breakdowns", breakdownId), patch);
      if (status === "resolved" && !hasOtherUnresolvedOnMachine) {
        await updateDoc(doc(db, "machines", target.machineId), {
          status: "running",
        });
      } else if (status === "in_repair") {
        await updateDoc(doc(db, "machines", target.machineId), {
          status: "maintenance",
        });
      }
    } else {
      setBreakdowns((prev) =>
        prev.map((b) => (b.id === breakdownId ? { ...b, ...patch } : b))
      );
      if (status === "resolved") {
        setMachines((prev) =>
          prev.map((m) =>
            m.id === target.machineId
              ? {
                  ...m,
                  status: hasOtherUnresolvedOnMachine ? m.status : "running",
                  totalDowntimeMins30d: m.totalDowntimeMins30d + resolvedMinutes,
                }
              : m
          )
        );
      } else if (status === "in_repair") {
        setMachines((prev) =>
          prev.map((m) =>
            m.id === target.machineId ? { ...m, status: "maintenance" } : m
          )
        );
      }
    }
  };

  const createMaintenanceTask: DataContextValue["createMaintenanceTask"] = async (
    input
  ) => {
    const machine = machines.find((m) => m.id === input.machineId);
    const tech = users.find((u) => u.uid === input.assignedToUid);
    if (!machine || !tech) throw new Error("Invalid machine or technician.");

    const refDoc = isFirebaseConfigured && db ? doc(collection(db, "maintenanceTasks")) : null;
    const newTask: MaintenanceTask = {
      id: refDoc ? refDoc.id : `tsk-${Date.now()}`,
      taskCode: `MT-2026-${String(90 + tasks.length).padStart(3, "0")}`,
      ...(input.breakdownId ? { breakdownId: input.breakdownId } : {}),
      machineId: machine.id,
      machineCode: machine.code,
      machineName: machine.name,
      title: input.title.trim(),
      description: input.description.trim(),
      priority: input.priority,
      status: "pending",
      assignedToUid: tech.uid,
      assignedToName: tech.name,
      createdByName: input.createdByName,
      dueDate: input.dueDate,
      createdAt: new Date().toISOString(),
      estimatedMinutes: Math.max(10, input.estimatedMinutes),
      notes: [],
    };

    if (isFirebaseConfigured && refDoc) {
      await setDoc(refDoc, newTask);
    } else {
      setTasks((prev) => [newTask, ...prev]);
    }

    await pushActivity({
      type: "maintenance",
      title: `Task ${newTask.taskCode} assigned to ${tech.name}`,
      description: `${machine.code}: ${newTask.title}`,
      actorName: input.createdByName,
      severity: "info",
    });
  };

  const updateMaintenanceTaskStatus: DataContextValue["updateMaintenanceTaskStatus"] =
    async (taskId, status, partsUsed, actualMinutes) => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return;
      const patch: Partial<MaintenanceTask> = {
        status,
        ...(partsUsed !== undefined ? { partsUsed } : {}),
        ...(actualMinutes !== undefined ? { actualMinutes } : {}),
        ...(status === "completed"
          ? { completedAt: new Date().toISOString() }
          : {}),
      };
      if (isFirebaseConfigured && db) {
        await updateDoc(doc(db, "maintenanceTasks", taskId), patch);
      } else {
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, ...patch } : t))
        );
      }
      if (status === "completed") {
        await pushActivity({
          type: "maintenance",
          title: `Task ${target.taskCode} completed`,
          description: `${target.machineCode}: ${target.title}`,
          actorName: target.assignedToName,
          severity: "success",
        });
      }
    };

  const addMaintenanceNote: DataContextValue["addMaintenanceNote"] = async (
    taskId,
    author,
    text
  ) => {
    const target = tasks.find((t) => t.id === taskId);
    if (!target || !text.trim()) return;
    const note = {
      id: `nt-${Date.now()}`,
      authorUid: author.uid,
      authorName: author.name,
      authorRole: author.role,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };
    const updatedNotes = [...target.notes, note];
    if (isFirebaseConfigured && db) {
      await updateDoc(doc(db, "maintenanceTasks", taskId), {
        notes: updatedNotes,
      });
    } else {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId ? { ...t, notes: updatedNotes } : t
        )
      );
    }
  };

  const submitHandover: DataContextValue["submitHandover"] = async (input) => {
    const refDoc = isFirebaseConfigured && db ? doc(collection(db, "shiftHandovers")) : null;
    const newHandover: ShiftHandover = {
      id: refDoc ? refDoc.id : `hnd-${Date.now()}`,
      shiftName: input.shiftName,
      nextShiftName: input.nextShiftName,
      date: new Date().toISOString().slice(0, 10),
      submittedByUid: input.submittedBy.uid,
      submittedByName: input.submittedBy.name,
      submittedByRole: input.submittedBy.role,
      submittedAt: new Date().toISOString(),
      summary: input.summary.trim(),
      unresolvedIssues: input.unresolvedIssues.filter((i) => i.trim().length > 0),
      flaggedMachineIds: input.flaggedMachineIds,
      ...(input.safetyNotes?.trim()
        ? { safetyNotes: input.safetyNotes.trim() }
        : {}),
      status: "open",
    };

    if (isFirebaseConfigured && refDoc) {
      await setDoc(refDoc, newHandover);
    } else {
      setHandovers((prev) => [newHandover, ...prev]);
    }

    await pushActivity({
      type: "handover",
      title: `${input.shiftName.split(" ")[0]} ${input.shiftName.split(" ")[1]} handover submitted`,
      description: `${newHandover.unresolvedIssues.length} unresolved item(s) logged`,
      actorName: input.submittedBy.name,
      severity: newHandover.unresolvedIssues.length > 0 ? "warning" : "info",
    });
  };

  const updateHandoverStatus: DataContextValue["updateHandoverStatus"] = async (
    handoverId,
    status,
    actorName
  ) => {
    const patch: Partial<ShiftHandover> = {
      status,
      acknowledgedByName: actorName,
      acknowledgedAt: new Date().toISOString(),
    };
    if (isFirebaseConfigured && db) {
      await updateDoc(doc(db, "shiftHandovers", handoverId), patch);
    } else {
      setHandovers((prev) =>
        prev.map((h) => (h.id === handoverId ? { ...h, ...patch } : h))
      );
    }
  };

  const createInvitation: DataContextValue["createInvitation"] = async (input) => {
    const email = input.email.trim().toLowerCase();
    if (users.some((u) => u.email.toLowerCase() === email)) {
      throw new Error("A team member with this email already exists.");
    }
    if (
      invitations.some(
        (i) => i.email.toLowerCase() === email && i.status === "pending"
      )
    ) {
      throw new Error("A pending invitation already exists for this email.");
    }

    const token = `SG-INV-${Math.floor(1000 + Math.random() * 9000)}-${Math.random()
      .toString(36)
      .substring(2, 4)
      .toUpperCase()}`;

    const refDoc = isFirebaseConfigured && db ? doc(collection(db, "invitations")) : null;
    const newInvite: TeamInvitation = {
      id: refDoc ? refDoc.id : `inv-${Date.now()}`,
      token,
      email,
      name: input.name.trim(),
      role: input.role,
      department: input.department.trim(),
      shift: input.shift,
      invitedByName: input.invitedByName,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      status: "pending",
    };

    if (isFirebaseConfigured && refDoc) {
      await setDoc(refDoc, newInvite);
    } else {
      setInvitations((prev) => [newInvite, ...prev]);
    }

    await pushActivity({
      type: "team",
      title: `Invitation created for ${newInvite.name}`,
      description: `Assigned role: ${newInvite.role}`,
      actorName: input.invitedByName,
      severity: "info",
    });

    return newInvite;
  };

  const revokeInvitation: DataContextValue["revokeInvitation"] = async (
    inviteId
  ) => {
    if (isFirebaseConfigured && db) {
      await updateDoc(doc(db, "invitations", inviteId), { status: "revoked" });
    } else {
      setInvitations((prev) =>
        prev.map((i) => (i.id === inviteId ? { ...i, status: "revoked" } : i))
      );
    }
  };

  const acceptInvitation: DataContextValue["acceptInvitation"] = async (
    token,
    name,
    password
  ) => {
    if (isFirebaseConfigured && functions) {
      const fn = httpsCallable<
        { token: string; name: string; password: string },
        UserProfile
      >(functions, "acceptInvitation");
      const result = await fn({ token, name, password });
      return result.data;
    }

    if (!isDemoAllowed) {
      throw new Error("Invitation acceptance is unavailable without Firebase.");
    }

    const invite = invitations.find(
      (i) => i.token.toUpperCase() === token.trim().toUpperCase()
    );
    if (!invite) {
      throw new Error(
        "Invalid invitation code. Please check with your plant supervisor."
      );
    }
    if (invite.status !== "pending") {
      throw new Error(`This invitation has already been ${invite.status}.`);
    }
    if (new Date(invite.expiresAt).getTime() < Date.now()) {
      throw new Error(
        "This invitation has expired. Ask your supervisor for a new invite."
      );
    }

    const initials = (name.trim() || invite.name)
      .split(" ")
      .map((p) => p[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);

    const newUser: UserProfile = {
      uid: `usr-${Date.now()}`,
      name: name.trim() || invite.name,
      email: invite.email,
      role: invite.role,
      department: invite.department,
      shift: invite.shift,
      status: "active",
      avatarInitials: initials || "SG",
      createdAt: new Date().toISOString(),
    };

    setUsers((prev) => [...prev, newUser]);
    setInvitations((prev) =>
      prev.map((i) =>
        i.id === invite.id ? { ...i, status: "accepted" } : i
      )
    );

    return newUser;
  };

  const updateUserStatus: DataContextValue["updateUserStatus"] = async (
    uid,
    status
  ) => {
    if (isFirebaseConfigured && db) {
      await updateDoc(doc(db, "users", uid), { status });
    } else {
      setUsers((prev) =>
        prev.map((u) => (u.uid === uid ? { ...u, status } : u))
      );
    }
  };

  const updateSettings: DataContextValue["updateSettings"] = async (next) => {
    if (isFirebaseConfigured && db) {
      await setDoc(doc(db, "settings", "workspace"), next);
    } else {
      setSettings(next);
    }
  };

  const resetDemoData = () => {
    if (isFirebaseConfigured || !isDemoAllowed) return;
    Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
    setUsers(DEMO_USERS);
    setMachines(DEMO_MACHINES);
    setBreakdowns(DEMO_BREAKDOWNS);
    setTasks(DEMO_TASKS);
    setHandovers(DEMO_HANDOVERS);
    setInvitations(DEMO_INVITATIONS);
    setSettings(DEMO_SETTINGS);
    setActivities(DEMO_ACTIVITIES);
  };

  return (
    <DataContext.Provider
      value={{
        users,
        machines,
        breakdowns,
        tasks,
        handovers,
        invitations,
        settings,
        activities,
        loading,
        isDemoMode: isDemoAllowed,
        addMachine,
        updateMachineStatus,
        reportBreakdown,
        updateBreakdownStatus,
        createMaintenanceTask,
        updateMaintenanceTaskStatus,
        addMaintenanceNote,
        submitHandover,
        updateHandoverStatus,
        createInvitation,
        revokeInvitation,
        acceptInvitation,
        updateUserStatus,
        updateSettings,
        resetDemoData,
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
