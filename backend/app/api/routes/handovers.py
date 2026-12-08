import uuid
from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload, selectinload

from app.api.dependencies import require_permission
from app.db.database import get_db
from app.db.models import Employee, HandoverItem, ShiftHandover
from app.schemas.schemas import ShiftHandoverCreate, ShiftHandoverOut, ShiftHandoverPatch
from app.services.serializers import log_activity, serialize_handover

router = APIRouter(prefix="/api/handovers", tags=["handovers"])


@router.get("", response_model=List[ShiftHandoverOut])
def list_handovers(
    _: Employee = Depends(require_permission("handovers:read")),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(ShiftHandover)
        .options(
            joinedload(ShiftHandover.submitted_by),
            joinedload(ShiftHandover.acknowledged_by),
            selectinload(ShiftHandover.items),
        )
        .order_by(ShiftHandover.submitted_at.desc())
        .all()
    )
    return [serialize_handover(h) for h in rows]


@router.post("", response_model=ShiftHandoverOut, status_code=status.HTTP_201_CREATED)
def create_handover(
    payload: ShiftHandoverCreate,
    current_user: Employee = Depends(require_permission("handovers:create")),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    handover = ShiftHandover(
        shift_name=payload.shiftName.strip(),
        next_shift_name=payload.nextShiftName.strip(),
        handover_date=now.strftime("%Y-%m-%d"),
        submitted_by_id=current_user.id,
        summary=payload.summary.strip(),
        flagged_machine_ids=payload.flaggedMachineIds,
        safety_notes=payload.safetyNotes.strip() if payload.safetyNotes else None,
        status="open",
        submitted_at=now,
    )
    db.add(handover)
    db.flush()

    for issue in payload.unresolvedIssues:
        cleaned = issue.strip()
        if cleaned:
            db.add(HandoverItem(handover_id=handover.id, description=cleaned))

    log_activity(
        db,
        "handover_submitted",
        f"Shift handover submitted: {handover.shift_name}",
        f"{current_user.name} submitted handover to {handover.next_shift_name}.",
        current_user,
        severity="info",
    )
    db.commit()
    db.refresh(handover)
    return serialize_handover(handover)


@router.patch("/{handover_id}", response_model=ShiftHandoverOut)
def update_handover(
    handover_id: str,
    payload: ShiftHandoverPatch,
    current_user: Employee = Depends(require_permission("handovers:review")),
    db: Session = Depends(get_db),
):
    try:
        hid = uuid.UUID(handover_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid handover ID format.",
        )

    handover = db.query(ShiftHandover).filter(ShiftHandover.id == hid).first()
    if not handover:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Shift handover not found.",
        )

    handover.status = payload.status
    if payload.status in ("acknowledged", "resolved") and not handover.acknowledged_at:
        handover.acknowledged_by_id = current_user.id
        handover.acknowledged_at = datetime.now(timezone.utc)

    log_activity(
        db,
        "handover_updated",
        f"Handover {payload.status}",
        f"{current_user.name} marked {handover.shift_name} handover as {payload.status}.",
        current_user,
        severity="info",
    )
    db.commit()
    db.refresh(handover)
    return serialize_handover(handover)
