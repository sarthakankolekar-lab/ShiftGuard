import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.dependencies import require_permission
from app.db.database import get_db
from app.db.models import (
    Breakdown,
    DailyInspection,
    Employee,
    InspectionChecklistItem,
    Machine,
    MaintenanceTask,
    PredictiveReport,
)
from app.services.prediction_client import (
    PredictionServiceUnavailable,
    is_prediction_service_configured,
    request_machine_prediction_report,
    request_overview_analysis,
)
from app.services.serializers import iso_utc, log_activity

router = APIRouter(prefix="/api/predictive", tags=["predictive"])


class GenerateReportRequest(BaseModel):
    machineId: str


def _serialize_inspection_for_server2(ins: DailyInspection) -> Dict[str, Any]:
    r = ins.readings
    return {
        "inspectionDate": ins.inspection_date,
        "shift": ins.shift,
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
    }


def _serialize_breakdown_for_server2(b: Breakdown) -> Dict[str, Any]:
    return {
        "ticketNumber": b.ticket_number,
        "faultCategory": b.fault_category,
        "severity": b.severity,
        "status": b.status,
        "downtimeMinutes": b.downtime_minutes,
        "isRepeatedFault": b.is_repeated_fault,
        "reportedAt": iso_utc(b.reported_at),
    }


@router.get("/overview")
async def get_predictive_overview(
    _: Employee = Depends(require_permission("predictive:read")),
    db: Session = Depends(get_db),
):
    machines = db.query(Machine).order_by(Machine.code.asc()).all()
    if not machines:
        return []

    cutoff_30d = datetime.now(timezone.utc) - timedelta(days=30)
    server2_machines: List[Dict[str, Any]] = []
    fallback_summaries: List[Dict[str, Any]] = []

    for m in machines:
        inspections_desc = (
            db.query(DailyInspection)
            .filter(DailyInspection.machine_id == m.id)
            .order_by(DailyInspection.inspection_date.desc(), DailyInspection.created_at.desc())
            .limit(60)
            .all()
        )
        inspections_asc = list(reversed(inspections_desc))
        inspections_count = (
            db.query(DailyInspection)
            .filter(DailyInspection.machine_id == m.id)
            .count()
        )
        latest_ins = inspections_desc[0] if inspections_desc else None

        checklist_warnings = (
            db.query(InspectionChecklistItem)
            .join(DailyInspection, InspectionChecklistItem.inspection_id == DailyInspection.id)
            .filter(
                DailyInspection.machine_id == m.id,
                InspectionChecklistItem.status.in_(["warning", "critical"]),
            )
            .count()
        )
        checklist_criticals = (
            db.query(InspectionChecklistItem)
            .join(DailyInspection, InspectionChecklistItem.inspection_id == DailyInspection.id)
            .filter(
                DailyInspection.machine_id == m.id,
                InspectionChecklistItem.status == "critical",
            )
            .count()
        )
        breakdowns_recent = (
            db.query(Breakdown)
            .filter(Breakdown.machine_id == m.id, Breakdown.reported_at >= cutoff_30d)
            .order_by(Breakdown.reported_at.asc())
            .all()
        )
        repeated_count = (
            db.query(Breakdown)
            .filter(Breakdown.machine_id == m.id, Breakdown.is_repeated_fault.is_(True))
            .count()
        )

        if checklist_criticals > 0:
            fallback_risk = "critical_finding"
            fallback_note = "Critical physical inspection finding recorded."
        elif inspections_count < 3:
            fallback_risk = "insufficient_data"
            fallback_note = (
                f"Insufficient historical data ({inspections_count}/3 inspections recorded)."
            )
        else:
            fallback_risk = "normal"
            fallback_note = "Awaiting Server 2 predictive evaluation."

        fallback_summaries.append(
            {
                "machineId": str(m.id),
                "machineCode": m.code,
                "machineName": m.name,
                "line": m.line,
                "category": m.category,
                "riskClassification": fallback_risk,
                "latestInspectionDate": latest_ins.inspection_date if latest_ins else None,
                "checklistWarningsCount": checklist_warnings,
                "repeatedAbnormalitiesCount": repeated_count,
                "breakdowns30d": len(breakdowns_recent),
                "dataPointsCount": inspections_count,
                "summaryNote": fallback_note,
            }
        )

        server2_machines.append(
            {
                "machineId": str(m.id),
                "machineCode": m.code,
                "machineName": m.name,
                "line": m.line,
                "category": m.category,
                "criticality": m.criticality,
                "status": m.status,
                "enabledSensors": m.enabled_sensors or [],
                "inspections": [
                    _serialize_inspection_for_server2(ins) for ins in inspections_asc
                ],
                "breakdowns": [
                    _serialize_breakdown_for_server2(b) for b in breakdowns_recent
                ],
                "inspectionsCount": inspections_count,
                "breakdowns30d": len(breakdowns_recent),
                "checklistWarningsCount": checklist_warnings,
                "repeatedAbnormalitiesCount": repeated_count,
                "latestInspectionDate": latest_ins.inspection_date if latest_ins else None,
            }
        )

    if is_prediction_service_configured():
        try:
            return await request_overview_analysis(server2_machines)
        except PredictionServiceUnavailable:
            return fallback_summaries

    return fallback_summaries


@router.get("/machines/{machine_id}/trends")
def get_machine_trends(
    machine_id: str,
    _: Employee = Depends(require_permission("predictive:read")),
    db: Session = Depends(get_db),
):
    try:
        mid = uuid.UUID(machine_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid machine ID format.",
        )

    machine = db.query(Machine).filter(Machine.id == mid).first()
    if not machine:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Machine not found.",
        )

    inspections = (
        db.query(DailyInspection)
        .filter(DailyInspection.machine_id == mid)
        .order_by(DailyInspection.inspection_date.asc(), DailyInspection.created_at.asc())
        .all()
    )

    points = []
    for ins in inspections:
        r = ins.readings
        points.append(
            {
                "date": ins.inspection_date,
                "temperatureC": r.temperature_c if r else None,
                "vibrationMmS": r.vibration_mm_s if r else None,
                "pressureBar": r.pressure_bar if r else None,
            }
        )

    return points


@router.get("/reports")
def list_predictive_reports(
    machine_id: Optional[uuid.UUID] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    _: Employee = Depends(require_permission("predictive:read")),
    db: Session = Depends(get_db),
):
    q = db.query(PredictiveReport)
    if machine_id is not None:
        q = q.filter(PredictiveReport.machine_id == machine_id)
    rows = q.order_by(PredictiveReport.generated_at.desc()).limit(limit).all()
    return [r.report_json for r in rows]


@router.post("/reports/generate")
async def generate_predictive_report(
    payload: GenerateReportRequest,
    actor: Employee = Depends(require_permission("predictive:generate")),
    db: Session = Depends(get_db),
):
    try:
        mid = uuid.UUID(payload.machineId)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid machine ID format.",
        )

    machine = db.query(Machine).filter(Machine.id == mid).first()
    if not machine:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Machine not found.",
        )

    inspections_desc = (
        db.query(DailyInspection)
        .filter(DailyInspection.machine_id == mid)
        .order_by(DailyInspection.inspection_date.desc(), DailyInspection.created_at.desc())
        .limit(60)
        .all()
    )
    inspections_asc = list(reversed(inspections_desc))

    breakdowns = (
        db.query(Breakdown)
        .filter(Breakdown.machine_id == mid)
        .order_by(Breakdown.reported_at.desc())
        .limit(60)
        .all()
    )
    tasks = (
        db.query(MaintenanceTask)
        .filter(MaintenanceTask.machine_id == mid)
        .order_by(MaintenanceTask.created_at.desc())
        .limit(40)
        .all()
    )

    server2_payload: Dict[str, Any] = {
        "machine": {
            "id": str(machine.id),
            "code": machine.code,
            "name": machine.name,
            "line": machine.line,
            "category": machine.category,
            "manufacturer": machine.manufacturer,
            "criticality": machine.criticality,
            "status": machine.status,
            "enabledSensors": machine.enabled_sensors or [],
        },
        "inspections": [
            _serialize_inspection_for_server2(ins) for ins in inspections_asc
        ],
        "breakdowns": [_serialize_breakdown_for_server2(b) for b in breakdowns],
        "maintenanceTasks": [
            {
                "taskCode": t.task_code,
                "priority": t.priority,
                "status": t.status,
                "estimatedMinutes": t.estimated_minutes,
                "actualMinutes": t.actual_minutes,
                "partsUsed": t.parts_used,
                "createdAt": iso_utc(t.created_at),
            }
            for t in tasks
        ],
    }

    try:
        report = await request_machine_prediction_report(server2_payload)
    except PredictionServiceUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        )

    report_id = uuid.uuid4()
    report["id"] = str(report_id)
    now = datetime.now(timezone.utc)
    if not report.get("generatedAt"):
        report["generatedAt"] = now.isoformat()

    risk_cls = str(report.get("riskClassification") or "insufficient_data")
    stored = PredictiveReport(
        id=report_id,
        machine_id=machine.id,
        generated_by_id=actor.id,
        risk_classification=risk_cls,
        report_json=report,
        generated_at=now,
    )
    db.add(stored)
    log_activity(
        db,
        "predictive",
        f"Predictive report generated for {machine.code}",
        f"Classification: {risk_cls}",
        actor,
        "warning" if risk_cls in ("maintenance_warning", "critical_finding") else "info",
    )
    db.commit()
    return report
