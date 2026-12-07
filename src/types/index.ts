export type UserRole = "main_employee" | "supervisor" | "operator" | "technician";

export type UserStatus = "active" | "invited" | "disabled";

export type ShiftName =
  | "Shift A (06:00–14:00)"
  | "Shift B (14:00–22:00)"
  | "Shift C (22:00–06:00)";

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  shift: ShiftName;
  status: UserStatus;
  avatarInitials: string;
  createdAt: string;
}

export type MachineStatus = "running" | "down" | "maintenance" | "idle";
export type MachineCriticality = "high" | "medium" | "low";

export type InspectionSensorKey =
  | "temperature"
  | "vibration"
  | "pressure"
  | "rpm"
  | "operatingHours";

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
  enabledSensors?: InspectionSensorKey[];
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
  faultCategory:
    | "Mechanical"
    | "Electrical"
    | "Hydraulic"
    | "Pneumatic"
    | "PLC / Controls"
    | "Thermal";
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

export type MaintenanceTaskStatus =
  | "pending"
  | "in_progress"
  | "awaiting_parts"
  | "completed";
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
  type: "breakdown" | "maintenance" | "handover" | "machine" | "team" | "inspection";
  title: string;
  description: string;
  actorName: string;
  timestamp: string;
  severity?: "info" | "warning" | "critical" | "success";
}

// --- Daily Inspection Module ---

export type ChecklistItemKey =
  | "oil_leakage"
  | "unusual_noise"
  | "overheating"
  | "physical_damage"
  | "loose_components"
  | "abnormal_vibration"
  | "cooling_system"
  | "lubrication"
  | "electrical";

export type ChecklistStatus = "normal" | "warning" | "critical" | "not_applicable";

export interface ChecklistFinding {
  key: ChecklistItemKey;
  label: string;
  status: ChecklistStatus;
  notes?: string;
}

export interface MachineReadings {
  temperatureC?: number | null;
  vibrationMmS?: number | null;
  pressureBar?: number | null;
  rpm?: number | null;
  operatingHours?: number | null;
}

export interface DailyInspection {
  id: string;
  machineId: string;
  machineCode: string;
  machineName: string;
  inspectionDate: string;
  shift: ShiftName;
  inspectorUid: string;
  inspectorName: string;
  readings: MachineReadings;
  checklist: ChecklistFinding[];
  observations?: string;
  riskClassification?: RiskClassification;
  createdAt: string;
}

export interface InspectionUploadRow {
  rowIndex: number;
  machineCode: string;
  inspectionDate: string;
  shift: string;
  temperatureC?: string;
  vibrationMmS?: string;
  pressureBar?: string;
  rpm?: string;
  operatingHours?: string;
  observations?: string;
  errors: string[];
}

export interface InspectionUploadPreview {
  uploadId: string;
  fileName: string;
  totalRows: number;
  validRows: number;
  errorRows: number;
  rows: InspectionUploadRow[];
}

// --- Predictive Intelligence & AI Reports ---

export type RiskClassification =
  | "normal"
  | "abnormal_trend"
  | "maintenance_warning"
  | "critical_finding"
  | "insufficient_data";

export interface SensorTrendPoint {
  date: string;
  temperatureC?: number | null;
  vibrationMmS?: number | null;
  pressureBar?: number | null;
}

export interface MachineHealthSummary {
  machineId: string;
  machineCode: string;
  machineName: string;
  line: string;
  category: string;
  riskClassification: RiskClassification;
  latestInspectionDate?: string;
  checklistWarningsCount: number;
  repeatedAbnormalitiesCount: number;
  breakdowns30d: number;
  dataPointsCount: number;
  summaryNote: string;
}

export interface PredictiveReport {
  id: string;
  generatedAt: string;
  machineId: string;
  machineCode: string;
  machineName: string;
  line: string;
  category: string;
  riskClassification: RiskClassification;
  latestInspection?: {
    date: string;
    shift: string;
    inspectorName: string;
    operatingHours?: number | null;
  };
  abnormalReadings: Array<{
    metric: string;
    value: string;
    baselineOrThreshold: string;
    status: "warning" | "critical";
  }>;
  checklistFindings: ChecklistFinding[];
  historicalComparison: string;
  possibleCauses: string[];
  recommendedActions: string[];
  aiExplanation: string;
  dataSufficiencyNote: string;
  predictionLimitations: string;
}
