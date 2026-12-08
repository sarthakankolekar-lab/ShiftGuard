import uuid
from datetime import datetime, timedelta, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.api.dependencies import get_current_employee, require_permission
from app.core.permissions import Role, normalize_role
from app.core.security import generate_invitation_token, hash_invitation_token
from app.db.database import get_db
from app.db.models import Employee, Invitation
from app.schemas.schemas import (
    EmployeeOut,
    EmployeeStatusPatch,
    InvitationCreate,
    InvitationOut,
)
from app.services.serializers import log_activity, serialize_employee, serialize_invitation

router = APIRouter(prefix="/api/team", tags=["team"])


def _find_employee_by_identifier(db: Session, identifier: str) -> Employee | None:
    try:
        emp_uuid = uuid.UUID(identifier)
        found = db.query(Employee).filter(Employee.id == emp_uuid).first()
        if found:
            return found
    except ValueError:
        pass
    return db.query(Employee).filter(Employee.firebase_uid == identifier).first()


@router.get("/members", response_model=List[EmployeeOut])
def list_team_members(
    _: Employee = Depends(get_current_employee),
    db: Session = Depends(get_db),
):
    employees = db.query(Employee).order_by(Employee.created_at.asc()).all()
    return [serialize_employee(e) for e in employees]


@router.patch("/members/{employee_id}", response_model=EmployeeOut)
def update_team_member_status(
    employee_id: str,
    payload: EmployeeStatusPatch,
    current_user: Employee = Depends(require_permission("team:manage")),
    db: Session = Depends(get_db),
):
    target = _find_employee_by_identifier(db, employee_id)
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Team member not found.",
        )

    if target.id == current_user.id and payload.status == "disabled":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot disable your own account.",
        )

    target.status = payload.status
    log_activity(
        db,
        "member_status_updated",
        f"Account {payload.status}: {target.name}",
        f"{current_user.name} set {target.email} status to {payload.status}.",
        current_user,
        severity="warning" if payload.status == "disabled" else "info",
    )
    db.commit()
    db.refresh(target)
    return serialize_employee(target)


@router.get("/invitations", response_model=List[InvitationOut])
def list_invitations(
    _: Employee = Depends(require_permission("team:manage")),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    invitations = (
        db.query(Invitation)
        .options(joinedload(Invitation.invited_by))
        .order_by(Invitation.created_at.desc())
        .all()
    )
    changed = False
    for inv in invitations:
        exp = inv.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if inv.status == "pending" and exp <= now:
            inv.status = "expired"
            changed = True
    if changed:
        db.commit()
    return [serialize_invitation(inv) for inv in invitations]


@router.post("/invitations", response_model=InvitationOut, status_code=status.HTTP_201_CREATED)
def create_invitation(
    payload: InvitationCreate,
    current_user: Employee = Depends(require_permission("team:manage")),
    db: Session = Depends(get_db),
):
    try:
        role_enum = normalize_role(payload.role)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )

    if role_enum == Role.MAIN_EMPLOYEE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot invite another Main Employee via invitation.",
        )

    email = payload.email.strip().lower()
    existing_emp = db.query(Employee).filter(Employee.email == email).first()
    if existing_emp:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An employee with this email already exists.",
        )

    existing_pending = (
        db.query(Invitation)
        .filter(Invitation.email == email, Invitation.status == "pending")
        .first()
    )
    if existing_pending:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A pending invitation already exists for this email.",
        )

    raw_token = generate_invitation_token()
    now = datetime.now(timezone.utc)
    inv = Invitation(
        token_hash=hash_invitation_token(raw_token),
        email=email,
        name=payload.name.strip(),
        role=role_enum.value,
        department=payload.department.strip(),
        shift=payload.shift.strip(),
        invited_by_id=current_user.id,
        status="pending",
        created_at=now,
        expires_at=now + timedelta(days=7),
    )
    db.add(inv)
    log_activity(
        db,
        "invitation_created",
        f"Invited {inv.name}",
        f"{current_user.name} invited {inv.email} as {inv.role}.",
        current_user,
        severity="info",
    )
    db.commit()
    db.refresh(inv)
    return serialize_invitation(inv, raw_token=raw_token)


@router.delete("/invitations/{invitation_id}", response_model=InvitationOut)
def revoke_invitation(
    invitation_id: str,
    current_user: Employee = Depends(require_permission("team:manage")),
    db: Session = Depends(get_db),
):
    try:
        inv_id = uuid.UUID(invitation_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid invitation ID format.",
        )

    inv = db.query(Invitation).filter(Invitation.id == inv_id).first()
    if not inv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invitation not found.",
        )

    if inv.status == "accepted":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Accepted invitations cannot be revoked.",
        )

    inv.status = "revoked"
    log_activity(
        db,
        "invitation_revoked",
        f"Revoked invitation for {inv.email}",
        f"{current_user.name} revoked invitation for {inv.email}.",
        current_user,
        severity="info",
    )
    db.commit()
    db.refresh(inv)
    return serialize_invitation(inv)
