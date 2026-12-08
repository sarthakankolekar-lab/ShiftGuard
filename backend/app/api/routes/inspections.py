import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload

from app.api.dependencies import require_permission
from app.core.config import get_settings
from app.core.permissions import Role, normalize_role
from app.db.database import get_db
from app.db.models import (
    DailyInspection,
    Employee,
    InspectionChecklistItem,
    InspectionReading,
    InspectionUploadBatch,
    Machine,
)
from app.schemas.schemas import (
    DailyInspectionCreate,
    DailyInspectionOut,
    InspectionConfirmOut,
    InspectionConfirmRequest,
    InspectionUploadPreviewOut,
)
from app.services.inspection_upload import parse_and_validate_inspection_file
from app.services.serializers import log_activity, serialize_inspection

router = APIRouter(prefix="/api/inspections", tags=["inspections"])


@router.get("", response_model=List[DailyInspectionOut])
def list_inspections(
    machine_id: Optional[uuid.UUID] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    actor: Employee = Depends(require_permission("inspections:read")),
    db: Session = Depends(get_db),
):
    q = db.query(DailyInspection).options(
        joinedload(DailyInspection.machine),
        joinedload(DailyInspection.inspector),
        joinedload(DailyInspection.readings),
        selectinload(DailyInspection.checklist_items),
    )
    if normalize_role(actor.role) == Role.OPERATOR:
        q = q.filter(DailyInspection.inspector_id == actor.id)
    if machine_id:
        q = q.filter(DailyInspection.machine_id == machine_id)
    rows = q.order_by(DailyInspection.created_at.desc()).offset(offset).limit(limit).all()
    return [serialize_inspection(i) for i in rows]


@router.post("", response_model=DailyInspectionOut, status_code=status.HTTP_201_CREATED)
def submit_inspection(
    payload: DailyInspectionCreate,
    actor: Employee = Depends(require_permission("inspections:create")),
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

    dup = (
        db.query(DailyInspection)
        .filter(
            DailyInspection.machine_id == machine.id,
            DailyInspection.inspection_date == payload.inspectionDate,
            DailyInspection.shift == payload.shift,
        )
        .first()
    )
    if dup:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An inspection already exists for this machine, date, and shift.",
        )

    for item in payload.checklist:
        if item.status in {"warning", "critical"} and not (item.notes and item.notes.strip()):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Description required for '{item.label}' ({item.status}).",
            )

    ins = DailyInspection(
        machine_id=machine.id,
        inspection_date=payload.inspectionDate,
        shift=payload.shift,
        inspector_id=actor.id,
        observations=payload.observations.strip() if payload.observations else None,
        risk_classification=None,
    )
    db.add(ins)
    db.flush()

    reading = InspectionReading(
        inspection_id=ins.id,
        temperature_c=payload.readings.temperatureC,
        vibration_mm_s=payload.readings.vibrationMmS,
        pressure_bar=payload.readings.pressureBar,
        rpm=payload.readings.rpm,
        operating_hours=payload.readings.operatingHours,
    )
    db.add(reading)

    for c in payload.checklist:
        db.add(
            InspectionChecklistItem(
                inspection_id=ins.id,
                item_key=c.key,
                label=c.label,
                status=c.status,
                notes=c.notes.strip() if c.notes else None,
            )
        )

    log_activity(
        db,
        "inspection",
        f"Daily inspection submitted for {machine.code}",
        f"{payload.inspectionDate} · {payload.shift}",
        actor,
        "info",
    )
    db.commit()
    db.refresh(ins)
    return serialize_inspection(ins)


@router.post("/upload", response_model=InspectionUploadPreviewOut)
async def upload_inspection_file(
    file: UploadFile = File(...),
    actor: Employee = Depends(require_permission("inspections:create")),
    db: Session = Depends(get_db),
):
    raw = await file.read()
    settings_cfg = get_settings()
    if len(raw) > settings_cfg.MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file exceeds 10 MB limit.",
        )

    try:
        rows, valid_count, error_count = parse_and_validate_inspection_file(
            file.filename or "",
            file.content_type,
            raw,
            db,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    batch = InspectionUploadBatch(
        uploaded_by_id=actor.id,
        file_name=file.filename or "upload",
        rows_json=rows,
        confirmed=False,
    )
    db.add(batch)
    db.commit()
    db.refresh(batch)

    return {
        "uploadId": str(batch.id),
        "fileName": batch.file_name,
        "totalRows": len(rows),
        "validRows": valid_count,
        "errorRows": error_count,
        "rows": rows,
    }


@router.post("/confirm", response_model=InspectionConfirmOut)
def confirm_inspection_upload(
    payload: InspectionConfirmRequest,
    actor: Employee = Depends(require_permission("inspections:create")),
    db: Session = Depends(get_db),
):
    try:
        batch_uuid = uuid.UUID(payload.uploadId)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid uploadId.",
        ) from exc

    batch = (
        db.query(InspectionUploadBatch)
        .filter(
            InspectionUploadBatch.id == batch_uuid,
            InspectionUploadBatch.uploaded_by_id == actor.id,
        )
        .first()
    )
    if not batch:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Upload batch not found.",
        )
    if batch.confirmed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This upload batch has already been confirmed.",
        )

    if not payload.rows:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No rows provided to confirm.",
        )

    machines_by_code = {m.code.upper(): m for m in db.query(Machine).all()}
    seen_in_batch: set[tuple[str, str, str]] = set()
    created_inspections: List[DailyInspection] = []

    for row in payload.rows:
        code = row.machineCode.strip().upper()
        insp_date = row.inspectionDate.strip()
        shift = row.shift.strip()
        machine = machines_by_code.get(code)
        if not machine:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Row {row.rowIndex}: Unknown machineCode '{code}'.",
            )

        batch_key = (code, insp_date, shift)
        if batch_key in seen_in_batch:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Row {row.rowIndex}: Duplicate row in batch for {code} on {insp_date} ({shift}).",
            )
        seen_in_batch.add(batch_key)

        dup = (
            db.query(DailyInspection)
            .filter(
                DailyInspection.machine_id == machine.id,
                DailyInspection.inspection_date == row.inspectionDate.strip(),
                DailyInspection.shift == row.shift.strip(),
            )
            .first()
        )
        if dup:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Row {row.rowIndex}: Duplicate inspection for {code} on {row.inspectionDate} ({row.shift}).",
            )

        def _f(v: Optional[str]) -> Optional[float]:
            if v is None or v.strip() == "":
                return None
            return float(v.strip())

        try:
            temp = _f(row.temperatureC)
            vib = _f(row.vibrationMmS)
            pres = _f(row.pressureBar)
            rpm = _f(row.rpm)
            hrs = _f(row.operatingHours)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Row {row.rowIndex}: Invalid numeric reading.",
            ) from exc

        ins = DailyInspection(
            machine_id=machine.id,
            inspection_date=row.inspectionDate.strip(),
            shift=row.shift.strip(),
            inspector_id=actor.id,
            observations=row.observations.strip() if row.observations else None,
        )
        db.add(ins)
        db.flush()
        db.add(
            InspectionReading(
                inspection_id=ins.id,
                temperature_c=temp,
                vibration_mm_s=vib,
                pressure_bar=pres,
                rpm=rpm,
                operating_hours=hrs,
            )
        )
        created_inspections.append(ins)

    batch.confirmed = True
    log_activity(
        db,
        "inspection",
        f"Batch upload confirmed ({len(created_inspections)} inspections)",
        f"File: {batch.file_name}",
        actor,
        "success",
    )
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="One or more inspections already exist for the same machine, date, and shift.",
        ) from exc
    for ins in created_inspections:
        db.refresh(ins)

    return {
        "insertedCount": len(created_inspections),
        "inspections": [serialize_inspection(i) for i in created_inspections],
    }


@router.get("/{inspection_id}", response_model=DailyInspectionOut)
def get_inspection(
    inspection_id: uuid.UUID,
    actor: Employee = Depends(require_permission("inspections:read")),
    db: Session = Depends(get_db),
):
    ins = db.query(DailyInspection).filter(DailyInspection.id == inspection_id).first()
    if not ins:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inspection not found.",
        )
    if (
        normalize_role(actor.role) == Role.OPERATOR
        and ins.inspector_id != actor.id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only view your own submitted inspections.",
        )
    return serialize_inspection(ins)
