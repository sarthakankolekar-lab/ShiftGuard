import uuid
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload, selectinload

from app.api.dependencies import require_permission
from app.core.permissions import Role, normalize_role
from app.db.database import get_db
from app.db.models import Breakdown, Employee, Machine, MaintenanceNote, MaintenanceTask
from app.schemas.schemas import (
    MaintenanceNoteCreate,
    MaintenanceTaskCreate,
    MaintenanceTaskOut,
    MaintenanceTaskPatch,
)
from app.services.serializers import log_activity, serialize_task

router = APIRouter(prefix="/api/maintenance", tags=["maintenance"])


@router.get("", response_model=List[MaintenanceTaskOut])
def list_tasks(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    actor: Employee = Depends(require_permission("maintenance:read")),
    db: Session = Depends(get_db),
):
    q = db.query(MaintenanceTask).options(
        joinedload(MaintenanceTask.machine),
        joinedload(MaintenanceTask.assigned_to),
        joinedload(MaintenanceTask.created_by),
        selectinload(MaintenanceTask.notes).joinedload(MaintenanceNote.author),
    )
    if normalize_role(actor.role) == Role.TECHNICIAN:
        q = q.filter(MaintenanceTask.assigned_to_id == actor.id)
    if status_filter:
        q = q.filter(MaintenanceTask.status == status_filter)
    rows = q.order_by(MaintenanceTask.created_at.desc()).offset(offset).limit(limit).all()
    return [serialize_task(t) for t in rows]


@router.post("", response_model=MaintenanceTaskOut, status_code=status.HTTP_201_CREATED)
def create_task(
    payload: MaintenanceTaskCreate,
    actor: Employee = Depends(require_permission("maintenance:create")),
    db: Session = Depends(get_db),
):
    try:
        m_uuid = uuid.UUID(payload.machineId)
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

    assignee = (
        db.query(Employee)
        .filter(Employee.firebase_uid == payload.assignedToUid, Employee.status == "active")
        .first()
    )
    if not assignee:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assigned technician not found or inactive.",
        )

    bd_uuid = None
    if payload.breakdownId:
        try:
            bd_uuid = uuid.UUID(payload.breakdownId)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid breakdownId.",
            ) from exc
        if not db.query(Breakdown).filter(Breakdown.id == bd_uuid).first():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Breakdown not found.",
            )

    count = db.query(MaintenanceTask).count()
    task_code = f"MT-{datetime.now(timezone.utc).year}-{count + 1:03d}"

    task = MaintenanceTask(
        task_code=task_code,
        breakdown_id=bd_uuid,
        machine_id=machine.id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        priority=payload.priority,
        status="pending",
        assigned_to_id=assignee.id,
        created_by_id=actor.id,
        due_date=payload.dueDate,
        estimated_minutes=payload.estimatedMinutes,
    )
    db.add(task)
    log_activity(
        db,
        "maintenance",
        f"Task {task.task_code} assigned to {assignee.name}",
        f"{machine.code}: {task.title}",
        actor,
        "info",
    )
    db.commit()
    db.refresh(task)
    return serialize_task(task)


@router.get("/{task_id}", response_model=MaintenanceTaskOut)
def get_task(
    task_id: uuid.UUID,
    actor: Employee = Depends(require_permission("maintenance:read")),
    db: Session = Depends(get_db),
):
    task = db.query(MaintenanceTask).filter(MaintenanceTask.id == task_id).first()
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Maintenance task not found.",
        )
    if (
        normalize_role(actor.role) == Role.TECHNICIAN
        and task.assigned_to_id != actor.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only view tasks assigned to you.",
        )
    return serialize_task(task)


@router.patch("/{task_id}", response_model=MaintenanceTaskOut)
def update_task(
    task_id: uuid.UUID,
    payload: MaintenanceTaskPatch,
    actor: Employee = Depends(require_permission("maintenance:update")),
    db: Session = Depends(get_db),
):
    task = db.query(MaintenanceTask).filter(MaintenanceTask.id == task_id).first()
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Maintenance task not found.",
        )
    if (
        normalize_role(actor.role) == Role.TECHNICIAN
        and task.assigned_to_id != actor.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only update tasks assigned to you.",
        )

    if payload.partsUsed is not None:
        task.parts_used = payload.partsUsed
    if payload.actualMinutes is not None:
        task.actual_minutes = payload.actualMinutes
    if payload.status is not None:
        task.status = payload.status
        if payload.status == "completed":
            task.completed_at = datetime.now(timezone.utc)
            if task.machine:
                task.machine.last_maintenance_date = datetime.now(
                    timezone.utc
                ).strftime("%Y-%m-%d")

    log_activity(
        db,
        "maintenance",
        f"Task {task.task_code} updated",
        f"Status: {task.status}",
        actor,
        "success" if task.status == "completed" else "info",
    )
    db.commit()
    db.refresh(task)
    return serialize_task(task)


@router.post("/{task_id}/notes", response_model=MaintenanceTaskOut)
def add_task_note(
    task_id: uuid.UUID,
    payload: MaintenanceNoteCreate,
    actor: Employee = Depends(require_permission("maintenance:update")),
    db: Session = Depends(get_db),
):
    task = db.query(MaintenanceTask).filter(MaintenanceTask.id == task_id).first()
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Maintenance task not found.",
        )
    if (
        normalize_role(actor.role) == Role.TECHNICIAN
        and task.assigned_to_id != actor.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only add notes to tasks assigned to you.",
        )

    note = MaintenanceNote(
        task_id=task.id,
        author_id=actor.id,
        text=payload.text.strip(),
    )
    db.add(note)
    db.commit()
    db.refresh(task)
    return serialize_task(task)
