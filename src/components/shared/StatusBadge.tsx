import { Badge } from "@/components/ui/badge";
import type {
  BreakdownSeverity,
  BreakdownStatus,
  HandoverStatus,
  MachineCriticality,
  MachineStatus,
  MaintenancePriority,
  MaintenanceTaskStatus,
  UserRole,
} from "@/types";

export function MachineStatusBadge({ status }: { status: MachineStatus }) {
  const map: Record<
    MachineStatus,
    { label: string; variant: "success" | "critical" | "warning" | "secondary"; dot: string }
  > = {
    running: { label: "Running", variant: "success", dot: "bg-[#16A34A]" },
    down: { label: "Down", variant: "critical", dot: "bg-[#DC2626]" },
    maintenance: { label: "In Maintenance", variant: "warning", dot: "bg-[#D97706]" },
    idle: { label: "Idle", variant: "secondary", dot: "bg-[#64748B]" },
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
    high: { label: "High Criticality", variant: "critical" },
    medium: { label: "Medium", variant: "warning" },
    low: { label: "Low", variant: "secondary" },
  };
  const cfg = map[level];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function SeverityBadge({ severity }: { severity: BreakdownSeverity }) {
  const map: Record<BreakdownSeverity, { label: string; variant: "critical" | "warning" | "default" | "secondary" }> = {
    critical: { label: "Critical", variant: "critical" },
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
    acknowledged: { label: "Acknowledged", variant: "warning" },
    in_repair: { label: "In Repair", variant: "default" },
    resolved: { label: "Resolved", variant: "success" },
  };
  const cfg = map[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function TaskStatusBadge({ status }: { status: MaintenanceTaskStatus }) {
  const map: Record<MaintenanceTaskStatus, { label: string; variant: "secondary" | "default" | "warning" | "success" }> = {
    pending: { label: "Pending", variant: "secondary" },
    in_progress: { label: "In Progress", variant: "default" },
    awaiting_parts: { label: "Awaiting Parts", variant: "warning" },
    completed: { label: "Completed", variant: "success" },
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
    acknowledged: { label: "Acknowledged", variant: "default" },
    resolved: { label: "Resolved", variant: "success" },
  };
  const cfg = map[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function RoleBadge({ role }: { role: UserRole }) {
  const map: Record<UserRole, { label: string; variant: "default" | "secondary" | "outline" }> = {
    supervisor: { label: "Supervisor", variant: "default" },
    technician: { label: "Maintenance Tech", variant: "outline" },
    operator: { label: "Operator", variant: "secondary" },
  };
  const cfg = map[role];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
