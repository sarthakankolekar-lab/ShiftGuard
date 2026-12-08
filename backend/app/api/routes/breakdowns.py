import os
import uuid
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session, joinedload

from app.api.dependencies import require_permission
from app.core.config import get_settings
from app.db.database import get_db
from app.db.models import ApplicationSettings, Breakdown, Employee, Machine
from app.schemas.schemas import BreakdownOut, BreakdownPatch
from app.services.serializers import log_activity, serialize_breakdown

router = APIRouter(prefix="/api/breakdowns", tags=["breakdowns"])

ALLOWED_ATTACHMENT_MIMES = {"image/png", "image/jpeg", "image/webp", "application/pdf"}
ALLOWED_SEVERITIES = {"critical", "high", "medium", "low"}


@router.get("", response_model=List[BreakdownOut])
def list_breakdowns(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    machine_id: Optional[uuid.UUID] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    _: Employee = Depends(require_permission("breakdowns:read")),
    db: Session = Depends(get_db),
):
    q = db.query(Breakdown).options(
        joinedload(Breakdown.machine),
        joinedload(Breakdown.reported_by),
        joinedload(Breakdown.assigned_technician),
    )
    if status_filter:
        q = q.filter(Breakdown.status == status_filter)
    if machine_id:
        q = q.filter(Breakdown.machine_id == machine_id)
    rows = q.order_by(Breakdown.reported_at.desc()).offset(offset).limit(limit).all()
    return [serialize_breakdown(b) for b in rows]


@router.post("", response_model=BreakdownOut, status_code=status.HTTP_201_CREATED)
async def create_breakdown(
    machineId: str = Form(...),
    title: str = Form(...),
    description: str = Form(default=""),
    faultCategory: str = Form(...),
    severity: str = Form(...),
    attachments: List[UploadFile] = File(default=[]),
    actor: Employee = Depends(require_permission("breakdowns:create")),
    db: Session = Depends(get_db),
):
    try:
        m_uuid = uuid.UUID(machineId)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid machineId.",
        ) from exc

    machine = db.query(Machine).filter(Machine.id == m_uuid).first()
    if not machine:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Machine not found.",
        )

    cleaned_title = title.strip()
    cleaned_category = faultCategory.strip()
    cleaned_severity = severity.strip().lower()
    if len(cleaned_title) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Title must be at least 2 characters.",
        )
    if not cleaned_category:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="faultCategory is required.",
        )
    if cleaned_severity not in ALLOWED_SEVERITIES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="severity must be one of: critical, high, medium, low.",
        )

    if len(attachments) > 4:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At most 4 attachments are allowed per breakdown.",
        )

    settings_cfg = get_settings()
    attachments_meta = []
    for f in attachments:
        content = await f.read()
        if len(content) > settings_cfg.MAX_UPLOAD_BYTES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Attachment exceeds 10 MB limit.",
            )
        if not f.content_type or f.content_type not in ALLOWED_ATTACHMENT_MIMES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported attachment type: {f.content_type or 'unknown'}",
            )
        safe_name = os.path.basename(f.filename or "attachment")[:160]
        attachments_meta.append(
            {
                "id": str(uuid.uuid4()),
                "name": safe_name,
                "size": len(content),
                "type": f.content_type,
                "url": "",
            }
        )

    ws_settings = db.query(ApplicationSettings).first()
    threshold = ws_settings.repeat_fault_threshold if ws_settings else 3
    window_days = ws_settings.repeat_fault_window_days if ws_settings else 30

    cutoff = datetime.now(timezone.utc) - timedelta(days=window_days)
    recent_count = (
        db.query(Breakdown)
        .filter(Breakdown.machine_id == machine.id, Breakdown.reported_at >= cutoff)
        .count()
    )
    repeat_count = recent_count + 1
    is_repeated = repeat_count >= threshold

    total_breakdowns = db.query(Breakdown).count()
    ticket_number = f"BD-{datetime.now(timezone.utc).year}-{total_breakdowns + 1:04d}"

    bd = Breakdown(
        ticket_number=ticket_number,
        machine_id=machine.id,
        title=title.strip(),
        description=description.strip(),
        fault_category=faultCategory.strip(),
        severity=severity.strip().lower(),
        status="open",
        reported_by_id=actor.id,
        downtime_minutes=0,
        is_repeated_fault=is_repeated,
        repeat_count_30d=repeat_count,
        attachments_meta=attachments_meta,
    )
    machine.status = "down"
    db.add(bd)
    log_activity(
        db,
        "breakdown",
        f"{severity.upper()} breakdown on {machine.code}",
        f"{bd.title}" + (f" (Repeated #{repeat_count})" if is_repeated else ""),
        actor,
        "critical" if severity.lower() == "critical" else "warning",
    )
    db.commit()
    db.refresh(bd)
    return serialize_breakdown(bd)


@router.get("/{breakdown_id}", response_model=BreakdownOut)
def get_breakdown(
    breakdown_id: uuid.UUID,
    _: Employee = Depends(require_permission("breakdowns:read")),
    db: Session = Depends(get_db),
):
    bd = db.query(Breakdown).filter(Breakdown.id == breakdown_id).first()
    if not bd:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Breakdown not found.",
        )
    return serialize_breakdown(bd)


@router.patch("/{breakdown_id}", response_model=BreakdownOut)
def update_breakdown(
    breakdown_id: uuid.UUID,
    payload: BreakdownPatch,
    actor: Employee = Depends(require_permission("breakdowns:update")),
    db: Session = Depends(get_db),
):
    bd = db.query(Breakdown).filter(Breakdown.id == breakdown_id).first()
    if not bd:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Breakdown not found.",
        )

    if payload.assignedTechnicianUid is not None:
        tech = (
            db.query(Employee)
            .filter(
                Employee.firebase_uid == payload.assignedTechnicianUid,
                Employee.status == "active",
            )
            .first()
        )
        if not tech:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Assigned technician not found or inactive.",
            )
        bd.assigned_technician_id = tech.id

    if payload.status is not None:
        bd.status = payload.status
        if payload.status == "resolved":
            now = datetime.now(timezone.utc)
            rep = (
                bd.reported_at
                if bd.reported_at.tzinfo
                else bd.reported_at.replace(tzinfo=timezone.utc)
            )
            bd.resolved_at = now
            bd.downtime_minutes = max(1, int((now - rep).total_seconds() // 60))

            other_open = (
                db.query(Breakdown)
                .filter(
                    Breakdown.machine_id == bd.machine_id,
                    Breakdown.id != bd.id,
                    Breakdown.status != "resolved",
                )
                .first()
            )
            if not other_open and bd.machine:
                bd.machine.status = "running"
        elif payload.status == "in_repair" and bd.machine:
            bd.machine.status = "maintenance"

    log_activity(
        db,
        "breakdown",
        f"Breakdown {bd.ticket_number} updated",
        f"Status set to {bd.status}",
        actor,
        "success" if bd.status == "resolved" else "info",
    )
    db.commit()
    db.refresh(bd)
    return serialize_breakdown(bd)
