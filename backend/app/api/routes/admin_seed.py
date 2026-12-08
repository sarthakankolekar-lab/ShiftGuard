from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.dependencies import get_current_employee
from app.core.config import get_settings
from app.core.permissions import Role, normalize_role
from app.db.database import get_db
from app.db.models import Employee
from app.services.demo_seed import run_demo_seed

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.post("/seed-demo")
def seed_demo_workspace(
    actor: Employee = Depends(get_current_employee),
    db: Session = Depends(get_db),
):
    """Protected one-time/idempotent demo data seeder for main_employee only."""
    if normalize_role(actor.role) != Role.MAIN_EMPLOYEE:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only main_employee administrators can run demo seeding.",
        )

    settings = get_settings()
    if not settings.ENABLE_DEMO_SEED:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo seeding is disabled. Set ENABLE_DEMO_SEED=true temporarily on Server 1 to enable.",
        )

    return run_demo_seed(db, actor)
