export type UserRole = "supervisor" | "operator" | "technician";

export type UserStatus = "active" | "invited" | "disabled";

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  shift: "Shift A (06:00–14:00)" | "Shift B (14:00–22:00)" | "Shift C (22:00–06:00)";
  status: UserStatus;
  avatarInitials: string;
  createdAt: string;
}

export type MachineStatus = "running" | "down" | "maintenance" | "idle";
export type MachineCriticality = "high" | "medium" | "low";

export interface Machine {
  id: string;
  code: string;
  name: string;
  line: string;
  category: string;
  manufacturer: string;
  criticality: MachineCriticality;
  status: MachineStatus;
  lastMaintenanceDate: string;
  uptimePercent: number;
  totalBreakdowns30d: number;
  totalDowntimeMins30d: number;
}

export type BreakdownSeverity = "critical" | "high" | "medium" | "low";
export type BreakdownStatus = "open" | "acknowledged" | "in_repair" | "resolved";

export interface BreakdownAttachment {
  id: string;
  name: string;
  size: number;
  type: string;
  url: string;
  file?: File;
}

export interface BreakdownReport {
  id: string;
  ticketNumber: string;
  machineId: string;
  machineCode: string;
  machineName: string;
  line: string;
  title: string;
  description: string;
  faultCategory: "Mechanical" | "Electrical" | "Hydraulic" | "Pneumatic" | "PLC / Controls" | "Thermal";
  severity: BreakdownSeverity;
  status: BreakdownStatus;
  reportedByUid: string;
  reportedByName: string;
  reportedAt: string;
  resolvedAt?: string;
  downtimeMinutes: number;
  isRepeatedFault: boolean;
  repeatCount30d: number;
  assignedTechnicianUid?: string;
  assignedTechnicianName?: string;
  attachments: BreakdownAttachment[];
}

export type MaintenanceTaskStatus = "pending" | "in_progress" | "awaiting_parts" | "completed";
export type MaintenancePriority = "urgent" | "high" | "normal" | "low";

export interface MaintenanceNote {
  id: string;
  authorUid: string;
  authorName: string;
  authorRole: UserRole;
  text: string;
  createdAt: string;
}

export interface MaintenanceTask {
  id: string;
  taskCode: string;
  breakdownId?: string;
  machineId: string;
  machineCode: string;
  machineName: string;
  title: string;
  description: string;
  priority: MaintenancePriority;
  status: MaintenanceTaskStatus;
  assignedToUid: string;
  assignedToName: string;
  createdByName: string;
  dueDate: string;
  createdAt: string;
  completedAt?: string;
  estimatedMinutes: number;
  actualMinutes?: number;
  partsUsed?: string;
  notes: MaintenanceNote[];
}

export type ShiftName = "Shift A (06:00–14:00)" | "Shift B (14:00–22:00)" | "Shift C (22:00–06:00)";
export type HandoverStatus = "open" | "acknowledged" | "resolved";

export interface ShiftHandover {
  id: string;
  shiftName: ShiftName;
  nextShiftName: ShiftName;
  date: string;
  submittedByUid: string;
  submittedByName: string;
  submittedByRole: UserRole;
  submittedAt: string;
  summary: string;
  unresolvedIssues: string[];
  flaggedMachineIds: string[];
  safetyNotes?: string;
  status: HandoverStatus;
  acknowledgedByName?: string;
  acknowledgedAt?: string;
}

export type InvitationStatus = "pending" | "accepted" | "revoked" | "expired";

export interface TeamInvitation {
  id: string;
  token: string;
  email: string;
  name: string;
  role: UserRole;
  department: string;
  shift: ShiftName;
  invitedByName: string;
  createdAt: string;
  expiresAt: string;
  status: InvitationStatus;
}

export interface FactorySettings {
  factoryName: string;
  factoryCode: string;
  location: string;
  timezone: string;
  repeatFaultThreshold: number;
  repeatFaultWindowDays: number;
  shiftASchedule: string;
  shiftBSchedule: string;
  shiftCSchedule: string;
  autoFlagCriticalDowntimeMins: number;
}

export interface ActivityEvent {
  id: string;
  type: "breakdown" | "maintenance" | "handover" | "machine" | "team";
  title: string;
  description: string;
  actorName: string;
  timestamp: string;
  severity?: "info" | "warning" | "critical" | "success";
}
