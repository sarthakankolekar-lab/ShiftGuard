import hmac
from datetime import datetime, timedelta, timezone
from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.dependencies import (
    get_current_employee,
    get_verified_firebase_claims,
    require_permission,
)
from app.core.config import get_settings
from app.core.permissions import Role, normalize_role
from app.core.security import (
    auth_rate_limiter,
    generate_invitation_token,
    hash_invitation_token,
    invite_rate_limiter,
)
from app.db.database import get_db
from app.db.models import Employee, Invitation
from app.schemas.schemas import (
    BootstrapRequest,
    EmployeeOut,
    InvitationAcceptRequest,
    InvitationCreate,
    InvitationOut,
    InvitationVerifyOut,
)
from app.services.serializers import (
    log_activity,
    serialize_employee,
    serialize_invitation,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _initials(name: str) -> str:
    parts = [p[0].upper() for p in name.strip().split() if p]
    return "".join(parts[:2]) or "SG"


@router.get("/me", response_model=EmployeeOut)
def get_me(employee: Employee = Depends(get_current_employee)):
    return serialize_employee(employee)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(employee: Employee = Depends(get_current_employee)):
    # Firebase handles client-side session revocation; endpoint confirms clean sign-out
    return None


@router.post("/bootstrap", response_model=EmployeeOut, status_code=status.HTTP_201_CREATED)
def bootstrap_main_employee(
    payload: BootstrapRequest,
    request: Request,
    claims: Dict[str, Any] = Depends(get_verified_firebase_claims),
    db: Session = Depends(get_db),
):
    """One-time secure bootstrap for the initial main_employee when no employees exist."""
    client_ip = request.client.host if request.client else "unknown"
    if not auth_rate_limiter.allow(f"bootstrap:{client_ip}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many bootstrap attempts.",
        )

    settings = get_settings()
    if not settings.BOOTSTRAP_SECRET:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bootstrap is disabled (BOOTSTRAP_SECRET not configured).",
        )
    if not hmac.compare_digest(payload.bootstrapSecret, settings.BOOTSTRAP_SECRET):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid bootstrap secret.",
        )

    existing_count = db.query(Employee).count()
    if existing_count > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Workspace already initialized. Use invitations to add employees.",
        )

    firebase_uid = str(claims.get("uid") or claims.get("sub") or "")
    email = str(claims.get("email") or "").strip().lower()
    if not firebase_uid or not email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Firebase token must include uid and verified email.",
        )

    emp = Employee(
        firebase_uid=firebase_uid,
        name=payload.name.strip(),
        email=email,
        role="main_employee",
        department=payload.department.strip(),
        shift=payload.shift.strip(),
        status="active",
        avatar_initials=_initials(payload.name),
    )
    db.add(emp)
    log_activity(
        db,
        "team",
        "Initial Main Employee provisioned",
        f"{emp.name} initialized the workspace",
        emp,
        "info",
    )
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Workspace already initialized. Use invitations to add employees.",
        ) from exc
    db.refresh(emp)
    return serialize_employee(emp)


@router.post("/invitations", response_model=InvitationOut, status_code=status.HTTP_201_CREATED)
def create_auth_invitation(
    payload: InvitationCreate,
    request: Request,
    actor: Employee = Depends(require_permission("team:manage")),
    db: Session = Depends(get_db),
):
    client_ip = request.client.host if request.client else "unknown"
    if not invite_rate_limiter.allow(f"create:{client_ip}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many invitation requests.",
        )

    email = payload.email.strip().lower()
    try:
        role_enum = normalize_role(payload.role)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    if role_enum == Role.MAIN_EMPLOYEE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot invite another Main Employee via invitation.",
        )
    role = role_enum.value

    if db.query(Employee).filter(Employee.email == email).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An employee with this email already exists.",
        )

    now = datetime.now(timezone.utc)
    existing_pending = (
        db.query(Invitation)
        .filter(
            Invitation.email == email,
            Invitation.status == "pending",
            Invitation.expires_at > now,
        )
        .first()
    )
    if existing_pending:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An active pending invitation already exists for this email.",
        )

    raw_token = generate_invitation_token()
    inv = Invitation(
        token_hash=hash_invitation_token(raw_token),
        email=email,
        name=payload.name.strip(),
        role=role,
        department=payload.department.strip(),
        shift=payload.shift.strip(),
        invited_by_id=actor.id,
        status="pending",
        expires_at=now + timedelta(days=7),
    )
    db.add(inv)
    log_activity(
        db,
        "team",
        f"Invitation created for {inv.name}",
        f"Assigned role: {inv.role}",
        actor,
        "info",
    )
    db.commit()
    db.refresh(inv)
    return serialize_invitation(inv, raw_token=raw_token)


@router.get("/invitations/verify", response_model=InvitationVerifyOut)
def verify_invitation(
    request: Request,
    token: str = Query(..., min_length=6),
    db: Session = Depends(get_db),
):
    client_ip = request.client.host if request.client else "unknown"
    if not invite_rate_limiter.allow(f"verify:{client_ip}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many verification attempts.",
        )

    token_hash = hash_invitation_token(token)
    inv = db.query(Invitation).filter(Invitation.token_hash == token_hash).first()
    if not inv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invalid invitation code.",
        )
    if inv.status != "pending":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invitation has already been {inv.status}.",
        )

    now = datetime.now(timezone.utc)
    exp = inv.expires_at if inv.expires_at.tzinfo else inv.expires_at.replace(tzinfo=timezone.utc)
    if exp < now:
        inv.status = "expired"
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invitation has expired.",
        )

    return {
        "email": inv.email,
        "name": inv.name,
        "role": inv.role,
        "department": inv.department,
        "shift": inv.shift,
    }


@router.post("/invitations/accept", response_model=EmployeeOut)
def accept_invitation(
    payload: InvitationAcceptRequest,
    request: Request,
    claims: Dict[str, Any] = Depends(get_verified_firebase_claims),
    db: Session = Depends(get_db),
):
    client_ip = request.client.host if request.client else "unknown"
    if not auth_rate_limiter.allow(f"accept:{client_ip}"):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many invitation acceptance attempts.",
        )

    firebase_uid = str(claims.get("uid") or claims.get("sub") or "")
    token_email = str(claims.get("email") or "").strip().lower()
    if not firebase_uid or not token_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Firebase token must contain uid and email.",
        )

    token_hash = hash_invitation_token(payload.token)
    inv = db.query(Invitation).filter(Invitation.token_hash == token_hash).first()
    if not inv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invalid invitation code.",
        )
    if inv.status != "pending":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invitation has already been {inv.status}.",
        )

    now = datetime.now(timezone.utc)
    exp = inv.expires_at if inv.expires_at.tzinfo else inv.expires_at.replace(tzinfo=timezone.utc)
    if exp < now:
        inv.status = "expired"
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invitation has expired.",
        )

    if token_email != inv.email.lower():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Authenticated Firebase email does not match the invitation email.",
        )

    if db.query(Employee).filter(Employee.firebase_uid == firebase_uid).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An employee record already exists for this Firebase user.",
        )

    display_name = payload.name.strip() or inv.name
    emp = Employee(
        firebase_uid=firebase_uid,
        name=display_name,
        email=inv.email.lower(),
        role=inv.role,  # Strictly enforced from invitation; never client-supplied
        department=inv.department,
        shift=inv.shift,
        status="active",
        avatar_initials=_initials(display_name),
    )
    db.add(emp)
    db.flush()

    inv.status = "accepted"
    inv.accepted_at = now
    inv.accepted_employee_id = emp.id

    log_activity(
        db,
        "team",
        f"{emp.name} joined workspace",
        f"Role: {emp.role}",
        emp,
        "success",
    )
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An employee record already exists for this Firebase user or invitation.",
        ) from exc
    db.refresh(emp)
    return serialize_employee(emp)
