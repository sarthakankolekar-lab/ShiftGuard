import uuid
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.dependencies import require_permission
from app.db.database import get_db
from app.db.models import Breakdown, Employee, Machine
from app.schemas.schemas import MachineCreate, MachineOut, MachinePatch
from app.services.serializers import log_activity, serialize_machine

router = APIRouter(prefix="/api/machines", tags=["machines"])


@router.get("", response_model=List[MachineOut])
def list_machines(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    _: Employee = Depends(require_permission("machines:read")),
    db: Session = Depends(get_db),
):
    q = db.query(Machine)
    if status_filter:
        q = q.filter(Machine.status == status_filter)
    rows = q.order_by(Machine.code.asc()).offset(offset).limit(limit).all()
    if not rows:
        return []

    cutoff = datetime.now(timezone.utc) - timedelta(days=30)
    machine_ids = [m.id for m in rows]
    agg_rows = (
        db.query(
            Breakdown.machine_id,
            func.count(Breakdown.id),
            func.coalesce(func.sum(Breakdown.downtime_minutes), 0),
        )
        .filter(Breakdown.machine_id.in_(machine_ids), Breakdown.reported_at >= cutoff)
        .group_by(Breakdown.machine_id)
        .all()
    )
    stats_map = {mid: (int(cnt), int(mins)) for mid, cnt, mins in agg_rows}
    return [serialize_machine(m, db, stats_map.get(m.id, (0, 0))) for m in rows]


@router.post("", response_model=MachineOut, status_code=status.HTTP_201_CREATED)
def create_machine(
    payload: MachineCreate,
    actor: Employee = Depends(require_permission("machines:write")),
    db: Session = Depends(get_db),
):
    code = payload.code.strip().upper()
    if db.query(Machine).filter(Machine.code == code).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Machine code {code} is already registered.",
        )

    machine = Machine(
        code=code,
        name=payload.name.strip(),
        line=payload.line.strip(),
        category=payload.category.strip(),
        manufacturer=payload.manufacturer.strip(),
        criticality=payload.criticality,
        status="running",
        last_maintenance_date=datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        enabled_sensors=payload.enabledSensors,
    )
    db.add(machine)
    log_activity(
        db,
        "machine",
        f"Machine {machine.code} registered",
        f"{machine.name} added to {machine.line}",
        actor,
        "info",
    )
    db.commit()
    db.refresh(machine)
    return serialize_machine(machine, db)


@router.get("/{machine_id}", response_model=MachineOut)
def get_machine(
    machine_id: uuid.UUID,
    _: Employee = Depends(require_permission("machines:read")),
    db: Session = Depends(get_db),
):
    machine = db.query(Machine).filter(Machine.id == machine_id).first()
    if not machine:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Machine not found.",
        )
    return serialize_machine(machine, db)


@router.patch("/{machine_id}", response_model=MachineOut)
def update_machine(
    machine_id: uuid.UUID,
    payload: MachinePatch,
    actor: Employee = Depends(require_permission("machines:write")),
    db: Session = Depends(get_db),
):
    machine = db.query(Machine).filter(Machine.id == machine_id).first()
    if not machine:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Machine not found.",
        )

    if payload.name is not None:
        machine.name = payload.name.strip()
    if payload.line is not None:
        machine.line = payload.line.strip()
    if payload.category is not None:
        machine.category = payload.category.strip()
    if payload.manufacturer is not None:
        machine.manufacturer = payload.manufacturer.strip()
    if payload.criticality is not None:
        machine.criticality = payload.criticality
    if payload.status is not None:
        machine.status = payload.status
    if payload.enabledSensors is not None:
        machine.enabled_sensors = payload.enabledSensors

    log_activity(
        db,
        "machine",
        f"Machine {machine.code} updated",
        f"Status: {machine.status}",
        actor,
        "info",
    )
    db.commit()
    db.refresh(machine)
    return serialize_machine(machine, db)
