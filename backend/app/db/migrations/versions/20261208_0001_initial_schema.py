"""Initial ShiftGuard schema

Revision ID: 20261208_0001
Revises: 
Create Date: 2026-12-08 00:50:00+00:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261208_0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "employees",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("firebase_uid", sa.String(length=128), nullable=False, unique=True),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False, unique=True),
        sa.Column("role", sa.String(length=40), nullable=False),
        sa.Column("department", sa.String(length=120), nullable=False, server_default=""),
        sa.Column("shift", sa.String(length=64), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="active"),
        sa.Column("avatar_initials", sa.String(length=8), nullable=False, server_default="SG"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_employees_firebase_uid", "employees", ["firebase_uid"])
    op.create_index("ix_employees_email", "employees", ["email"])
    op.create_index("ix_employees_role", "employees", ["role"])
    op.create_index("ix_employees_status", "employees", ["status"])
    op.create_index(
        "uq_single_main_employee",
        "employees",
        ["role"],
        unique=True,
        postgresql_where=sa.text("role = 'main_employee'"),
    )

    op.create_table(
        "invitations",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("token_hash", sa.String(length=64), nullable=False, unique=True),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("role", sa.String(length=40), nullable=False),
        sa.Column("department", sa.String(length=120), nullable=False, server_default=""),
        sa.Column("shift", sa.String(length=64), nullable=False),
        sa.Column("invited_by_id", sa.Uuid(as_uuid=True), sa.ForeignKey("employees.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="pending"),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("accepted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("accepted_employee_id", sa.Uuid(as_uuid=True), sa.ForeignKey("employees.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_invitations_token_hash", "invitations", ["token_hash"])
    op.create_index("ix_invitations_email", "invitations", ["email"])
    op.create_index("ix_invitations_status", "invitations", ["status"])

    op.create_table(
        "machines",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("code", sa.String(length=40), nullable=False, unique=True),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("line", sa.String(length=160), nullable=False),
        sa.Column("category", sa.String(length=100), nullable=False),
        sa.Column("manufacturer", sa.String(length=120), nullable=False),
        sa.Column("criticality", sa.String(length=20), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("last_maintenance_date", sa.String(length=20), nullable=False, server_default=""),
        sa.Column("enabled_sensors", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_machines_code", "machines", ["code"])
    op.create_index("ix_machines_status", "machines", ["status"])

    op.create_table(
        "breakdowns",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("ticket_number", sa.String(length=40), nullable=False, unique=True),
        sa.Column("machine_id", sa.Uuid(as_uuid=True), sa.ForeignKey("machines.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("fault_category", sa.String(length=60), nullable=False),
        sa.Column("severity", sa.String(length=32), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("reported_by_id", sa.Uuid(as_uuid=True), sa.ForeignKey("employees.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("assigned_technician_id", sa.Uuid(as_uuid=True), sa.ForeignKey("employees.id", ondelete="SET NULL"), nullable=True),
        sa.Column("downtime_minutes", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("is_repeated_fault", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("repeat_count_30d", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("attachments_meta", sa.JSON(), nullable=False),
        sa.Column("reported_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_breakdowns_ticket_number", "breakdowns", ["ticket_number"])
    op.create_index("ix_breakdowns_machine_reported", "breakdowns", ["machine_id", "reported_at"])

    op.create_table(
        "maintenance_tasks",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("task_code", sa.String(length=40), nullable=False, unique=True),
        sa.Column("breakdown_id", sa.Uuid(as_uuid=True), sa.ForeignKey("breakdowns.id", ondelete="SET NULL"), nullable=True),
        sa.Column("machine_id", sa.Uuid(as_uuid=True), sa.ForeignKey("machines.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("priority", sa.String(length=32), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("assigned_to_id", sa.Uuid(as_uuid=True), sa.ForeignKey("employees.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("created_by_id", sa.Uuid(as_uuid=True), sa.ForeignKey("employees.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("due_date", sa.String(length=20), nullable=False),
        sa.Column("estimated_minutes", sa.Integer(), nullable=False, server_default="60"),
        sa.Column("actual_minutes", sa.Integer(), nullable=True),
        sa.Column("parts_used", sa.Text(), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "maintenance_notes",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("task_id", sa.Uuid(as_uuid=True), sa.ForeignKey("maintenance_tasks.id", ondelete="CASCADE"), nullable=False),
        sa.Column("author_id", sa.Uuid(as_uuid=True), sa.ForeignKey("employees.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "daily_inspections",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("machine_id", sa.Uuid(as_uuid=True), sa.ForeignKey("machines.id", ondelete="CASCADE"), nullable=False),
        sa.Column("inspection_date", sa.String(length=20), nullable=False),
        sa.Column("shift", sa.String(length=64), nullable=False),
        sa.Column("inspector_id", sa.Uuid(as_uuid=True), sa.ForeignKey("employees.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("observations", sa.Text(), nullable=True),
        sa.Column("risk_classification", sa.String(length=40), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("machine_id", "inspection_date", "shift", name="uq_inspection_machine_date_shift"),
    )

    op.create_table(
        "inspection_readings",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("inspection_id", sa.Uuid(as_uuid=True), sa.ForeignKey("daily_inspections.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("temperature_c", sa.Float(), nullable=True),
        sa.Column("vibration_mm_s", sa.Float(), nullable=True),
        sa.Column("pressure_bar", sa.Float(), nullable=True),
        sa.Column("rpm", sa.Float(), nullable=True),
        sa.Column("operating_hours", sa.Float(), nullable=True),
    )

    op.create_table(
        "inspection_checklist_items",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("inspection_id", sa.Uuid(as_uuid=True), sa.ForeignKey("daily_inspections.id", ondelete="CASCADE"), nullable=False),
        sa.Column("item_key", sa.String(length=64), nullable=False),
        sa.Column("label", sa.String(length=120), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
    )

    op.create_table(
        "inspection_upload_batches",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("uploaded_by_id", sa.Uuid(as_uuid=True), sa.ForeignKey("employees.id", ondelete="CASCADE"), nullable=False),
        sa.Column("file_name", sa.String(length=255), nullable=False),
        sa.Column("rows_json", sa.JSON(), nullable=False),
        sa.Column("confirmed", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "shift_handovers",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("shift_name", sa.String(length=64), nullable=False),
        sa.Column("next_shift_name", sa.String(length=64), nullable=False),
        sa.Column("handover_date", sa.String(length=20), nullable=False),
        sa.Column("submitted_by_id", sa.Uuid(as_uuid=True), sa.ForeignKey("employees.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("safety_notes", sa.Text(), nullable=True),
        sa.Column("flagged_machine_ids", sa.JSON(), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("acknowledged_by_id", sa.Uuid(as_uuid=True), sa.ForeignKey("employees.id", ondelete="SET NULL"), nullable=True),
        sa.Column("acknowledged_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("submitted_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "handover_items",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("handover_id", sa.Uuid(as_uuid=True), sa.ForeignKey("shift_handovers.id", ondelete="CASCADE"), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("is_resolved", sa.Boolean(), nullable=False, server_default="false"),
    )

    op.create_table(
        "application_settings",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("workspace_key", sa.String(length=40), nullable=False, unique=True),
        sa.Column("factory_name", sa.String(length=200), nullable=False, server_default=""),
        sa.Column("factory_code", sa.String(length=40), nullable=False, server_default="ShiftGuard"),
        sa.Column("location", sa.String(length=200), nullable=False, server_default=""),
        sa.Column("timezone", sa.String(length=80), nullable=False, server_default="UTC"),
        sa.Column("repeat_fault_threshold", sa.Integer(), nullable=False, server_default="3"),
        sa.Column("repeat_fault_window_days", sa.Integer(), nullable=False, server_default="30"),
        sa.Column("shift_a_schedule", sa.String(length=64), nullable=False),
        sa.Column("shift_b_schedule", sa.String(length=64), nullable=False),
        sa.Column("shift_c_schedule", sa.String(length=64), nullable=False),
        sa.Column("auto_flag_critical_downtime_mins", sa.Integer(), nullable=False, server_default="60"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "activity_logs",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("event_type", sa.String(length=40), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("actor_name", sa.String(length=120), nullable=False),
        sa.Column("actor_id", sa.Uuid(as_uuid=True), sa.ForeignKey("employees.id", ondelete="SET NULL"), nullable=True),
        sa.Column("severity", sa.String(length=20), nullable=False, server_default="info"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    for table in [
        "activity_logs",
        "application_settings",
        "handover_items",
        "shift_handovers",
        "inspection_upload_batches",
        "inspection_checklist_items",
        "inspection_readings",
        "daily_inspections",
        "maintenance_notes",
        "maintenance_tasks",
        "breakdowns",
        "machines",
        "invitations",
        "employees",
    ]:
        op.drop_table(table)
