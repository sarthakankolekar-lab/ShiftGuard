import { Badge } from "@/components/ui/badge";
import type {
  BreakdownSeverity,
  BreakdownStatus,
  ChecklistStatus,
  HandoverStatus,
  MachineCriticality,
  MachineStatus,
  MaintenancePriority,
  MaintenanceTaskStatus,
  RiskClassification,
  UserRole,
} from "@/types";

export function MachineStatusBadge({ status }: { status: MachineStatus }) {
  const map: Record<
    MachineStatus,
    { label: string; variant: "success" | "critical" | "warning" | "secondary"; dot: string }
  > = {
    running: { label: "Working", variant: "success", dot: "bg-[#22C55E]" },
    down: { label: "Stopped", variant: "critical", dot: "bg-[#EF4444]" },
    maintenance: { label: "Being Repaired", variant: "warning", dot: "bg-[#F59E0B]" },
    idle: { label: "Not in Use", variant: "secondary", dot: "bg-[#71717A]" },
  };
  const cfg = map[status];
  return (
    <Badge variant={cfg.variant}>
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </Badge>
  );
}

export function CriticalityBadge({ level }: { level: MachineCriticality }) {
  const map: Record<MachineCriticality, { label: string; variant: "critical" | "warning" | "secondary" }> = {
    high: { label: "High Impact", variant: "critical" },
    medium: { label: "Medium Impact", variant: "warning" },
    low: { label: "Low Impact", variant: "secondary" },
  };
  const cfg = map[level];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function SeverityBadge({ severity }: { severity: BreakdownSeverity }) {
  const map: Record<BreakdownSeverity, { label: string; variant: "critical" | "warning" | "default" | "secondary" }> = {
    critical: { label: "Line Stopped", variant: "critical" },
    high: { label: "High", variant: "warning" },
    medium: { label: "Medium", variant: "default" },
    low: { label: "Low", variant: "secondary" },
  };
  const cfg = map[severity];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function BreakdownStatusBadge({ status }: { status: BreakdownStatus }) {
  const map: Record<BreakdownStatus, { label: string; variant: "critical" | "warning" | "default" | "success" }> = {
    open: { label: "Open", variant: "critical" },
    acknowledged: { label: "Seen", variant: "warning" },
    in_repair: { label: "Fixing", variant: "default" },
    resolved: { label: "Fixed", variant: "success" },
  };
  const cfg = map[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function TaskStatusBadge({ status }: { status: MaintenanceTaskStatus }) {
  const map: Record<MaintenanceTaskStatus, { label: string; variant: "secondary" | "default" | "warning" | "success" }> = {
    pending: { label: "Pending", variant: "secondary" },
    in_progress: { label: "Working On It", variant: "default" },
    awaiting_parts: { label: "Waiting for Parts", variant: "warning" },
    completed: { label: "Done", variant: "success" },
  };
  const cfg = map[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function PriorityBadge({ priority }: { priority: MaintenancePriority }) {
  const map: Record<MaintenancePriority, { label: string; variant: "critical" | "warning" | "default" | "secondary" }> = {
    urgent: { label: "Urgent", variant: "critical" },
    high: { label: "High", variant: "warning" },
    normal: { label: "Normal", variant: "default" },
    low: { label: "Low", variant: "secondary" },
  };
  const cfg = map[priority];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function HandoverStatusBadge({ status }: { status: HandoverStatus }) {
  const map: Record<HandoverStatus, { label: string; variant: "warning" | "default" | "success" }> = {
    open: { label: "Needs Review", variant: "warning" },
    acknowledged: { label: "Seen", variant: "default" },
    resolved: { label: "Closed", variant: "success" },
  };
  const cfg = map[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function RoleBadge({ role }: { role: UserRole }) {
  const map: Record<UserRole, { label: string; variant: "default" | "secondary" | "outline" }> = {
    main_employee: { label: "Main Employee", variant: "default" },
    supervisor: { label: "Supervisor", variant: "default" },
    technician: { label: "Technician", variant: "outline" },
    operator: { label: "Operator", variant: "secondary" },
  };
  const cfg = map[role];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function RiskClassificationBadge({ risk }: { risk: RiskClassification }) {
  const map: Record<
    RiskClassification,
    { label: string; variant: "success" | "default" | "warning" | "critical" | "secondary" }
  > = {
    normal: { label: "Normal Condition", variant: "success" },
    abnormal_trend: { label: "Abnormal Trend", variant: "default" },
    maintenance_warning: { label: "Maintenance Warning", variant: "warning" },
    critical_finding: { label: "Critical Finding", variant: "critical" },
    insufficient_data: { label: "Insufficient Historical Data", variant: "secondary" },
  };
  const cfg = map[risk];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function ChecklistStatusBadge({ status }: { status: ChecklistStatus }) {
  const map: Record<
    ChecklistStatus,
    { label: string; variant: "success" | "warning" | "critical" | "secondary" }
  > = {
    normal: { label: "Normal", variant: "success" },
    warning: { label: "Warning", variant: "warning" },
    critical: { label: "Critical", variant: "critical" },
    not_applicable: { label: "N/A", variant: "secondary" },
  };
  const cfg = map[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
