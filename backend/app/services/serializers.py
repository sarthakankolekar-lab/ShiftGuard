from datetime import datetime, timedelta, timezone
from typing import Optional

from sqlalchemy.orm import Session

from app.db.models import (
    ActivityLog,
    ApplicationSettings,
    Breakdown,
    DailyInspection,
    Employee,
    Invitation,
    Machine,
    MaintenanceTask,
    ShiftHandover,
)


def iso_utc(dt: Optional[datetime]) -> Optional[str]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc).isoformat()


def serialize_employee(emp: Employee) -> dict:
    return {
        "uid": emp.firebase_uid,
        "name": emp.name,
        "email": emp.email,
        "role": emp.role,
        "department": emp.department,
        "shift": emp.shift,
        "status": emp.status,
        "avatarInitials": emp.avatar_initials,
        "createdAt": iso_utc(emp.created_at),
    }


def serialize_invitation(inv: Invitation, raw_token: Optional[str] = None) -> dict:
    return {
        "id": str(inv.id),
        "token": raw_token,
        "email": inv.email,
        "name": inv.name,
        "role": inv.role,
        "department": inv.department,
        "shift": inv.shift,
        "invitedByName": inv.invited_by.name if inv.invited_by else "",
        "createdAt": iso_utc(inv.created_at),
        "expiresAt": iso_utc(inv.expires_at),
        "status": inv.status,
    }


def serialize_machine(
    m: Machine,
    db: Session,
    stats_30d: Optional[tuple[int, int]] = None,
) -> dict:
    if stats_30d is not None:
        total_bd, total_mins = stats_30d
    else:
        cutoff = datetime.now(timezone.utc) - timedelta(days=30)
        recent_breakdowns = (
            db.query(Breakdown)
            .filter(Breakdown.machine_id == m.id, Breakdown.reported_at >= cutoff)
            .all()
        )
        total_bd = len(recent_breakdowns)
        total_mins = sum(b.downtime_minutes for b in recent_breakdowns)
    total_period_mins = 30 * 24 * 60
    uptime = max(0.0, round(100.0 * (1.0 - (total_mins / total_period_mins)), 1))

    return {
        "id": str(m.id),
        "code": m.code,
        "name": m.name,
        "line": m.line,
        "category": m.category,
        "manufacturer": m.manufacturer,
        "criticality": m.criticality,
        "status": m.status,
        "lastMaintenanceDate": m.last_maintenance_date,
        "uptimePercent": uptime,
        "totalBreakdowns30d": total_bd,
        "totalDowntimeMins30d": total_mins,
        "enabledSensors": m.enabled_sensors,
    }


def serialize_breakdown(b: Breakdown) -> dict:
    return {
        "id": str(b.id),
        "ticketNumber": b.ticket_number,
        "machineId": str(b.machine_id),
        "machineCode": b.machine.code if b.machine else "",
        "machineName": b.machine.name if b.machine else "",
        "line": b.machine.line if b.machine else "",
        "title": b.title,
        "description": b.description,
        "faultCategory": b.fault_category,
        "severity": b.severity,
        "status": b.status,
        "reportedByUid": b.reported_by.firebase_uid if b.reported_by else "",
        "reportedByName": b.reported_by.name if b.reported_by else "",
        "reportedAt": iso_utc(b.reported_at),
        "resolvedAt": iso_utc(b.resolved_at),
        "downtimeMinutes": b.downtime_minutes,
        "isRepeatedFault": b.is_repeated_fault,
        "repeatCount30d": b.repeat_count_30d,
        "assignedTechnicianUid": (
            b.assigned_technician.firebase_uid if b.assigned_technician else None
        ),
        "assignedTechnicianName": (
            b.assigned_technician.name if b.assigned_technician else None
        ),
        "attachments": b.attachments_meta or [],
    }


def serialize_task(t: MaintenanceTask) -> dict:
    return {
        "id": str(t.id),
        "taskCode": t.task_code,
        "breakdownId": str(t.breakdown_id) if t.breakdown_id else None,
        "machineId": str(t.machine_id),
        "machineCode": t.machine.code if t.machine else "",
        "machineName": t.machine.name if t.machine else "",
        "title": t.title,
        "description": t.description,
        "priority": t.priority,
        "status": t.status,
        "assignedToUid": t.assigned_to.firebase_uid if t.assigned_to else "",
        "assignedToName": t.assigned_to.name if t.assigned_to else "",
        "createdByName": t.created_by.name if t.created_by else "",
        "dueDate": t.due_date,
        "createdAt": iso_utc(t.created_at),
        "completedAt": iso_utc(t.completed_at),
        "estimatedMinutes": t.estimated_minutes,
        "actualMinutes": t.actual_minutes,
        "partsUsed": t.parts_used,
        "notes": [
            {
                "id": str(n.id),
                "authorUid": n.author.firebase_uid if n.author else "",
                "authorName": n.author.name if n.author else "",
                "authorRole": n.author.role if n.author else "",
                "text": n.text,
                "createdAt": iso_utc(n.created_at),
            }
            for n in t.notes
        ],
    }


def serialize_inspection(ins: DailyInspection) -> dict:
    r = ins.readings
    return {
        "id": str(ins.id),
        "machineId": str(ins.machine_id),
        "machineCode": ins.machine.code if ins.machine else "",
        "machineName": ins.machine.name if ins.machine else "",
        "inspectionDate": ins.inspection_date,
        "shift": ins.shift,
        "inspectorUid": ins.inspector.firebase_uid if ins.inspector else "",
        "inspectorName": ins.inspector.name if ins.inspector else "",
        "readings": {
            "temperatureC": r.temperature_c if r else None,
            "vibrationMmS": r.vibration_mm_s if r else None,
            "pressureBar": r.pressure_bar if r else None,
            "rpm": r.rpm if r else None,
            "operatingHours": r.operating_hours if r else None,
        },
        "checklist": [
            {
                "key": c.item_key,
                "label": c.label,
                "status": c.status,
                "notes": c.notes,
            }
            for c in ins.checklist_items
        ],
        "observations": ins.observations,
        "riskClassification": ins.risk_classification,
        "createdAt": iso_utc(ins.created_at),
    }


def serialize_handover(h: ShiftHandover) -> dict:
    return {
        "id": str(h.id),
        "shiftName": h.shift_name,
        "nextShiftName": h.next_shift_name,
        "date": h.handover_date,
        "submittedByUid": h.submitted_by.firebase_uid if h.submitted_by else "",
        "submittedByName": h.submitted_by.name if h.submitted_by else "",
        "submittedByRole": h.submitted_by.role if h.submitted_by else "",
        "submittedAt": iso_utc(h.submitted_at),
        "summary": h.summary,
        "unresolvedIssues": [i.description for i in h.items],
        "flaggedMachineIds": h.flagged_machine_ids or [],
        "safetyNotes": h.safety_notes,
        "status": h.status,
        "acknowledgedByName": h.acknowledged_by.name if h.acknowledged_by else None,
        "acknowledgedAt": iso_utc(h.acknowledged_at),
    }


def serialize_settings(s: ApplicationSettings) -> dict:
    return {
        "factoryName": s.factory_name,
        "factoryCode": s.factory_code,
        "location": s.location,
        "timezone": s.timezone,
        "repeatFaultThreshold": s.repeat_fault_threshold,
        "repeatFaultWindowDays": s.repeat_fault_window_days,
        "shiftASchedule": s.shift_a_schedule,
        "shiftBSchedule": s.shift_b_schedule,
        "shiftCSchedule": s.shift_c_schedule,
        "autoFlagCriticalDowntimeMins": s.auto_flag_critical_downtime_mins,
    }


def log_activity(
    db: Session,
    event_type: str,
    title: str,
    description: str,
    actor: Optional[Employee],
    severity: str = "info",
) -> None:
    entry = ActivityLog(
        event_type=event_type,
        title=title,
        description=description,
        actor_name=actor.name if actor else "System",
        actor_id=actor.id if actor else None,
        severity=severity,
    )
    db.add(entry)
