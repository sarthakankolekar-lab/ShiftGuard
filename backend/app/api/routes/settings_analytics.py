from datetime import datetime, timedelta, timezone
from typing import List

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_employee, require_permission
from app.db.database import get_db
from app.db.models import (
    ActivityLog,
    ApplicationSettings,
    Breakdown,
    DailyInspection,
    Employee,
    Machine,
    MaintenanceTask,
)
from app.schemas.schemas import ActivityOut, SettingsSchema
from app.services.serializers import iso_utc, log_activity, serialize_settings

router = APIRouter(prefix="/api", tags=["settings-analytics"])


def _get_or_create_settings(db: Session) -> ApplicationSettings:
    s = (
        db.query(ApplicationSettings)
        .filter(ApplicationSettings.workspace_key == "default")
        .first()
    )
    if not s:
        s = db.query(ApplicationSettings).first()
    if not s:
        s = ApplicationSettings(workspace_key="default")
        db.add(s)
        db.commit()
        db.refresh(s)
    return s


@router.get("/settings", response_model=SettingsSchema)
def get_settings_endpoint(
    _: Employee = Depends(get_current_employee),
    db: Session = Depends(get_db),
):
    return serialize_settings(_get_or_create_settings(db))


@router.put("/settings", response_model=SettingsSchema)
def update_settings_endpoint(
    payload: SettingsSchema,
    current_user: Employee = Depends(require_permission("settings:write")),
    db: Session = Depends(get_db),
):
    s = _get_or_create_settings(db)
    s.factory_name = payload.factoryName.strip()
    s.factory_code = payload.factoryCode.strip() or "ShiftGuard"
    s.location = payload.location.strip()
    s.timezone = payload.timezone.strip() or "UTC"
    s.repeat_fault_threshold = payload.repeatFaultThreshold
    s.repeat_fault_window_days = payload.repeatFaultWindowDays
    s.shift_a_schedule = payload.shiftASchedule.strip()
    s.shift_b_schedule = payload.shiftBSchedule.strip()
    s.shift_c_schedule = payload.shiftCSchedule.strip()
    s.auto_flag_critical_downtime_mins = payload.autoFlagCriticalDowntimeMins

    log_activity(
        db,
        "settings_updated",
        "Factory settings updated",
        f"{current_user.name} updated application settings.",
        current_user,
        severity="info",
    )
    db.commit()
    db.refresh(s)
    return serialize_settings(s)


@router.get("/activities", response_model=List[ActivityOut])
def list_activities(
    limit: int = Query(default=25, ge=1, le=200),
    _: Employee = Depends(get_current_employee),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(ActivityLog)
        .order_by(ActivityLog.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": str(a.id),
            "type": a.event_type,
            "title": a.title,
            "description": a.description,
            "actorName": a.actor_name,
            "timestamp": iso_utc(a.created_at) or "",
            "severity": a.severity,
        }
        for a in rows
    ]


@router.get("/analytics/summary")
def get_analytics_summary(
    _: Employee = Depends(require_permission("analytics:read")),
    db: Session = Depends(get_db),
):
    machines = db.query(Machine).all()
    breakdowns = db.query(Breakdown).all()
    tasks = db.query(MaintenanceTask).all()
    inspections = db.query(DailyInspection).all()

    cutoff_30d = datetime.now(timezone.utc) - timedelta(days=30)
    recent_breakdowns = [
        b
        for b in breakdowns
        if (b.reported_at.replace(tzinfo=timezone.utc) if b.reported_at.tzinfo is None else b.reported_at) >= cutoff_30d
    ]

    total_downtime_mins = sum(b.downtime_minutes for b in recent_breakdowns)
    open_breakdowns = sum(1 for b in breakdowns if b.status != "resolved")
    completed_tasks = sum(1 for t in tasks if t.status == "completed")
    pending_tasks = sum(1 for t in tasks if t.status != "completed")

    fault_by_category: dict[str, int] = {}
    for b in recent_breakdowns:
        fault_by_category[b.fault_category] = fault_by_category.get(b.fault_category, 0) + 1

    return {
        "totalMachines": len(machines),
        "runningMachines": sum(1 for m in machines if m.status == "running"),
        "downMachines": sum(1 for m in machines if m.status == "down"),
        "totalBreakdowns30d": len(recent_breakdowns),
        "openBreakdowns": open_breakdowns,
        "totalDowntimeMins30d": total_downtime_mins,
        "totalMaintenanceTasks": len(tasks),
        "completedMaintenanceTasks": completed_tasks,
        "pendingMaintenanceTasks": pending_tasks,
        "totalInspections": len(inspections),
        "faultsByCategory": fault_by_category,
    }
