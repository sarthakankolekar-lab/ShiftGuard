import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Employee(Base):
    __tablename__ = "employees"
    __table_args__ = (
        Index(
            "uq_single_main_employee",
            "role",
            unique=True,
            postgresql_where=text("role = 'main_employee'"),
            sqlite_where=text("role = 'main_employee'"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    firebase_uid: Mapped[str] = mapped_column(
        String(128), unique=True, nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(
        String(255), unique=True, nullable=False, index=True
    )
    role: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    department: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    shift: Mapped[str] = mapped_column(
        String(64), nullable=False, default="Shift A (06:00–14:00)"
    )
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="active", index=True
    )
    avatar_initials: Mapped[str] = mapped_column(String(8), nullable=False, default="SG")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )


class Invitation(Base):
    __tablename__ = "invitations"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    token_hash: Mapped[str] = mapped_column(
        String(64), unique=True, nullable=False, index=True
    )
    email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    role: Mapped[str] = mapped_column(String(40), nullable=False)
    department: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    shift: Mapped[str] = mapped_column(
        String(64), nullable=False, default="Shift A (06:00–14:00)"
    )
    invited_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("employees.id", ondelete="RESTRICT"), nullable=False
    )
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="pending", index=True
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    accepted_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    accepted_employee_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("employees.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    invited_by: Mapped["Employee"] = relationship(foreign_keys=[invited_by_id])


class Machine(Base):
    __tablename__ = "machines"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    code: Mapped[str] = mapped_column(
        String(40), unique=True, nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    line: Mapped[str] = mapped_column(String(160), nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False, default="General")
    manufacturer: Mapped[str] = mapped_column(String(120), nullable=False, default="OEM")
    criticality: Mapped[str] = mapped_column(
        String(20), nullable=False, default="medium"
    )
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="running", index=True
    )
    last_maintenance_date: Mapped[str] = mapped_column(String(20), nullable=False, default="")
    enabled_sensors: Mapped[Optional[List[str]]] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )


class Breakdown(Base):
    __tablename__ = "breakdowns"
    __table_args__ = (
        Index("ix_breakdowns_machine_reported", "machine_id", "reported_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    ticket_number: Mapped[str] = mapped_column(
        String(40), unique=True, nullable=False, index=True
    )
    machine_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("machines.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    fault_category: Mapped[str] = mapped_column(String(60), nullable=False)
    severity: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="open", index=True
    )
    reported_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("employees.id", ondelete="RESTRICT"), nullable=False
    )
    assigned_technician_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("employees.id", ondelete="SET NULL"), nullable=True
    )
    downtime_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_repeated_fault: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    repeat_count_30d: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    attachments_meta: Mapped[List[Dict[str, Any]]] = mapped_column(
        JSON, nullable=False, default=list
    )
    reported_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, index=True
    )
    resolved_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    machine: Mapped["Machine"] = relationship()
    reported_by: Mapped["Employee"] = relationship(foreign_keys=[reported_by_id])
    assigned_technician: Mapped[Optional["Employee"]] = relationship(
        foreign_keys=[assigned_technician_id]
    )


class MaintenanceTask(Base):
    __tablename__ = "maintenance_tasks"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    task_code: Mapped[str] = mapped_column(
        String(40), unique=True, nullable=False, index=True
    )
    breakdown_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("breakdowns.id", ondelete="SET NULL"), nullable=True
    )
    machine_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("machines.id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    priority: Mapped[str] = mapped_column(String(32), nullable=False, default="normal")
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="pending", index=True
    )
    assigned_to_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("employees.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    created_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("employees.id", ondelete="RESTRICT"), nullable=False
    )
    due_date: Mapped[str] = mapped_column(String(20), nullable=False)
    estimated_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=60)
    actual_minutes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    parts_used: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    completed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    machine: Mapped["Machine"] = relationship()
    assigned_to: Mapped["Employee"] = relationship(foreign_keys=[assigned_to_id])
    created_by: Mapped["Employee"] = relationship(foreign_keys=[created_by_id])
    notes: Mapped[List["MaintenanceNote"]] = relationship(
        back_populates="task", cascade="all, delete-orphan", order_by="MaintenanceNote.created_at"
    )


class MaintenanceNote(Base):
    __tablename__ = "maintenance_notes"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    task_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("maintenance_tasks.id", ondelete="CASCADE"), nullable=False, index=True
    )
    author_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("employees.id", ondelete="RESTRICT"), nullable=False
    )
    text: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    task: Mapped["MaintenanceTask"] = relationship(back_populates="notes")
    author: Mapped["Employee"] = relationship()


class DailyInspection(Base):
    __tablename__ = "daily_inspections"
    __table_args__ = (
        UniqueConstraint(
            "machine_id",
            "inspection_date",
            "shift",
            name="uq_inspection_machine_date_shift",
        ),
        Index("ix_inspections_machine_date", "machine_id", "inspection_date"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    machine_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("machines.id", ondelete="CASCADE"), nullable=False
    )
    inspection_date: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    shift: Mapped[str] = mapped_column(String(64), nullable=False)
    inspector_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("employees.id", ondelete="RESTRICT"), nullable=False
    )
    observations: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    risk_classification: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    machine: Mapped["Machine"] = relationship()
    inspector: Mapped["Employee"] = relationship()
    readings: Mapped[Optional["InspectionReading"]] = relationship(
        back_populates="inspection", uselist=False, cascade="all, delete-orphan"
    )
    checklist_items: Mapped[List["InspectionChecklistItem"]] = relationship(
        back_populates="inspection", cascade="all, delete-orphan"
    )


class InspectionReading(Base):
    __tablename__ = "inspection_readings"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    inspection_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("daily_inspections.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    temperature_c: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    vibration_mm_s: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pressure_bar: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    rpm: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    operating_hours: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    inspection: Mapped["DailyInspection"] = relationship(back_populates="readings")


class InspectionChecklistItem(Base):
    __tablename__ = "inspection_checklist_items"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    inspection_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("daily_inspections.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    item_key: Mapped[str] = mapped_column(String(64), nullable=False)
    label: Mapped[str] = mapped_column(String(120), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    inspection: Mapped["DailyInspection"] = relationship(back_populates="checklist_items")


class InspectionUploadBatch(Base):
    """Stores parsed upload preview rows safely in PostgreSQL until confirmed."""

    __tablename__ = "inspection_upload_batches"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    uploaded_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("employees.id", ondelete="CASCADE"), nullable=False
    )
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    rows_json: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, nullable=False)
    confirmed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )


class ShiftHandover(Base):
    __tablename__ = "shift_handovers"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    shift_name: Mapped[str] = mapped_column(String(64), nullable=False)
    next_shift_name: Mapped[str] = mapped_column(String(64), nullable=False)
    handover_date: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    submitted_by_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("employees.id", ondelete="RESTRICT"), nullable=False
    )
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    safety_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    flagged_machine_ids: Mapped[List[str]] = mapped_column(
        JSON, nullable=False, default=list
    )
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="open", index=True
    )
    acknowledged_by_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("employees.id", ondelete="SET NULL"), nullable=True
    )
    acknowledged_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    submitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, index=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    submitted_by: Mapped["Employee"] = relationship(foreign_keys=[submitted_by_id])
    acknowledged_by: Mapped[Optional["Employee"]] = relationship(
        foreign_keys=[acknowledged_by_id]
    )
    items: Mapped[List["HandoverItem"]] = relationship(
        back_populates="handover", cascade="all, delete-orphan"
    )


class HandoverItem(Base):
    __tablename__ = "handover_items"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    handover_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("shift_handovers.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    description: Mapped[str] = mapped_column(Text, nullable=False)
    is_resolved: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    handover: Mapped["ShiftHandover"] = relationship(back_populates="items")


class ApplicationSettings(Base):
    __tablename__ = "application_settings"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    workspace_key: Mapped[str] = mapped_column(
        String(40), unique=True, nullable=False, default="default"
    )
    factory_name: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    factory_code: Mapped[str] = mapped_column(String(40), nullable=False, default="ShiftGuard")
    location: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    timezone: Mapped[str] = mapped_column(String(80), nullable=False, default="UTC")
    repeat_fault_threshold: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    repeat_fault_window_days: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    shift_a_schedule: Mapped[str] = mapped_column(
        String(64), nullable=False, default="06:00 – 14:00"
    )
    shift_b_schedule: Mapped[str] = mapped_column(
        String(64), nullable=False, default="14:00 – 22:00"
    )
    shift_c_schedule: Mapped[str] = mapped_column(
        String(64), nullable=False, default="22:00 – 06:00"
    )
    auto_flag_critical_downtime_mins: Mapped[int] = mapped_column(
        Integer, nullable=False, default=60
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )


class ActivityLog(Base):
    __tablename__ = "activity_logs"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    event_type: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    actor_name: Mapped[str] = mapped_column(String(120), nullable=False)
    actor_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("employees.id", ondelete="SET NULL"), nullable=True
    )
    severity: Mapped[str] = mapped_column(String(20), nullable=False, default="info")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, index=True
    )


class PredictiveReport(Base):
    __tablename__ = "predictive_reports"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    machine_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("machines.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    generated_by_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("employees.id", ondelete="SET NULL"), nullable=True
    )
    risk_classification: Mapped[str] = mapped_column(
        String(40), nullable=False, index=True
    )
    report_json: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False)
    generated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
