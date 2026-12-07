import type {
  ActivityEvent,
  BreakdownReport,
  DailyInspection,
  FactorySettings,
  InspectionUploadPreview,
  InspectionUploadRow,
  Machine,
  MachineHealthSummary,
  MaintenanceTask,
  PredictiveReport,
  SensorTrendPoint,
  ShiftHandover,
  TeamInvitation,
  UserProfile,
} from "@/types";

const rawBase = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";
export const API_BASE_URL = rawBase.replace(/\/+$/, "");
export const isApiConfigured = API_BASE_URL.length > 0;

const AUTH_TOKEN_KEY = "shiftguard_auth_token";

export function getStoredAuthToken(): string | null {
  try {
    return sessionStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string | null) {
  try {
    if (token) {
      sessionStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  if (!isApiConfigured) {
    throw new ApiError(
      "Inspection Analysis API (VITE_API_BASE_URL) is not configured yet.",
      503
    );
  }

  const token = getStoredAuthToken();
  const isFormData = options.body instanceof FormData;

  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((options.headers as Record<string, string>) ?? {}),
  };

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      credentials: "include",
    });
  } catch {
    throw new ApiError(
      "Unable to reach the ShiftGuard backend service. Verify VITE_API_BASE_URL and server status.",
      0
    );
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { detail?: string; message?: string };
      detail = body.detail ?? body.message ?? detail;
    } catch {
      // keep default detail
    }
    throw new ApiError(detail, res.status);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export const api = {
  // --- Auth & Invitations ---
  login: (email: string, password: string) =>
    request<{ accessToken: string; user: UserProfile }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  me: () => request<UserProfile>("/api/auth/me"),

  logout: () => request<void>("/api/auth/logout", { method: "POST" }),

  requestPasswordReset: (email: string) =>
    request<{ message: string }>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  verifyInvitation: (token: string) =>
    request<{
      email: string;
      name: string;
      role: UserProfile["role"];
      department: string;
      shift: UserProfile["shift"];
    }>(`/api/auth/invitations/verify?token=${encodeURIComponent(token)}`),

  acceptInvitation: (payload: {
    token: string;
    name: string;
    password: string;
  }) =>
    request<{ accessToken: string; user: UserProfile }>(
      "/api/auth/invitations/accept",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  // --- Machines ---
  getMachines: () => request<Machine[]>("/api/machines"),
  createMachine: (payload: Partial<Machine>) =>
    request<Machine>("/api/machines", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateMachine: (id: string, payload: Partial<Machine>) =>
    request<Machine>(`/api/machines/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  // --- Breakdowns ---
  getBreakdowns: () => request<BreakdownReport[]>("/api/breakdowns"),
  createBreakdown: (payload: FormData) =>
    request<BreakdownReport>("/api/breakdowns", {
      method: "POST",
      body: payload,
    }),
  updateBreakdown: (
    id: string,
    payload: {
      status?: BreakdownReport["status"];
      assignedTechnicianUid?: string;
    }
  ) =>
    request<BreakdownReport>(`/api/breakdowns/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  // --- Maintenance Tasks ---
  getMaintenanceTasks: () => request<MaintenanceTask[]>("/api/maintenance"),
  createMaintenanceTask: (payload: Partial<MaintenanceTask>) =>
    request<MaintenanceTask>("/api/maintenance", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateMaintenanceTask: (
    id: string,
    payload: {
      status?: MaintenanceTask["status"];
      partsUsed?: string;
      actualMinutes?: number;
    }
  ) =>
    request<MaintenanceTask>(`/api/maintenance/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  addMaintenanceNote: (taskId: string, text: string) =>
    request<MaintenanceTask>(
      `/api/maintenance/${encodeURIComponent(taskId)}/notes`,
      {
        method: "POST",
        body: JSON.stringify({ text }),
      }
    ),

  // --- Daily Inspections (Server 1) ---
  getInspections: () => request<DailyInspection[]>("/api/inspections"),
  submitInspection: (
    payload: Omit<
      DailyInspection,
      "id" | "machineCode" | "machineName" | "inspectorUid" | "inspectorName" | "createdAt"
    >
  ) =>
    request<DailyInspection>("/api/inspections", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  uploadInspectionFile: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<InspectionUploadPreview>("/api/inspections/upload", {
      method: "POST",
      body: fd,
    });
  },
  confirmInspectionUpload: (uploadId: string, rows: InspectionUploadRow[]) =>
    request<{ insertedCount: number; inspections: DailyInspection[] }>(
      "/api/inspections/confirm",
      {
        method: "POST",
        body: JSON.stringify({ uploadId, rows }),
      }
    ),

  // --- Predictive Intelligence & Reports (Server 1 -> Server 2) ---
  getPredictiveOverview: () =>
    request<MachineHealthSummary[]>("/api/predictive/overview"),
  getMachineTrends: (machineId: string) =>
    request<SensorTrendPoint[]>(
      `/api/predictive/machines/${encodeURIComponent(machineId)}/trends`
    ),
  getPredictiveReports: () =>
    request<PredictiveReport[]>("/api/predictive/reports"),
  generatePredictiveReport: (machineId: string) =>
    request<PredictiveReport>("/api/predictive/reports/generate", {
      method: "POST",
      body: JSON.stringify({ machineId }),
    }),

  // --- Shift Handovers ---
  getHandovers: () => request<ShiftHandover[]>("/api/handovers"),
  submitHandover: (payload: {
    shiftName: ShiftHandover["shiftName"];
    nextShiftName: ShiftHandover["nextShiftName"];
    summary: string;
    unresolvedIssues: string[];
    flaggedMachineIds: string[];
    safetyNotes?: string;
  }) =>
    request<ShiftHandover>("/api/handovers", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateHandoverStatus: (id: string, status: ShiftHandover["status"]) =>
    request<ShiftHandover>(`/api/handovers/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  // --- Team & Invitations ---
  getTeamMembers: () => request<UserProfile[]>("/api/team/members"),
  updateTeamMemberStatus: (uid: string, status: UserProfile["status"]) =>
    request<UserProfile>(`/api/team/members/${encodeURIComponent(uid)}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  getInvitations: () => request<TeamInvitation[]>("/api/team/invitations"),
  createInvitation: (payload: {
    name: string;
    email: string;
    role: UserProfile["role"];
    department: string;
    shift: UserProfile["shift"];
  }) =>
    request<TeamInvitation>("/api/team/invitations", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  revokeInvitation: (inviteId: string) =>
    request<TeamInvitation>(
      `/api/team/invitations/${encodeURIComponent(inviteId)}`,
      {
        method: "DELETE",
      }
    ),

  // --- Settings & Activity ---
  getSettings: () => request<FactorySettings>("/api/settings"),
  updateSettings: (next: FactorySettings) =>
    request<FactorySettings>("/api/settings", {
      method: "PUT",
      body: JSON.stringify(next),
    }),
  getActivities: () => request<ActivityEvent[]>("/api/activities"),
};
