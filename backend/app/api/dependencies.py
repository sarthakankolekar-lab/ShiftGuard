from typing import Callable, Dict, Any

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

from app.core.permissions import has_permission
from app.core.security import (
    FirebaseTokenVerificationError,
    verify_firebase_id_token,
)
from app.db.database import get_db
from app.db.models import Employee


def _extract_bearer_token(authorization: str | None) -> str:
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Authorization Bearer header.",
        )
    parts = authorization.split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Authorization header format.",
        )
    return parts[1].strip()


def get_verified_firebase_claims(
    authorization: str | None = Header(default=None),
) -> Dict[str, Any]:
    token = _extract_bearer_token(authorization)
    try:
        return verify_firebase_id_token(token)
    except FirebaseTokenVerificationError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
        ) from exc


def get_current_employee(
    claims: Dict[str, Any] = Depends(get_verified_firebase_claims),
    db: Session = Depends(get_db),
) -> Employee:
    firebase_uid = claims.get("uid") or claims.get("sub")
    if not firebase_uid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token does not contain a valid Firebase UID.",
        )

    employee = (
        db.query(Employee)
        .filter(Employee.firebase_uid == str(firebase_uid))
        .first()
    )
    if not employee:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Employee profile not found. An invitation is required.",
        )
    if employee.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Employee account is disabled.",
        )
    return employee


def require_permission(permission: str) -> Callable[..., Employee]:
    def dependency(
        employee: Employee = Depends(get_current_employee),
    ) -> Employee:
        if not has_permission(employee.role, permission):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions for this action.",
            )
        return employee

    return dependency
