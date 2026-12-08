"""Add predictive_reports table

Revision ID: 20261208_0002
Revises: 20261208_0001
Create Date: 2026-12-08 08:12:00+00:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261208_0002"
down_revision: Union[str, None] = "20261208_0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "predictive_reports",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "machine_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("machines.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "generated_by_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("employees.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("risk_classification", sa.String(length=40), nullable=False),
        sa.Column("report_json", sa.JSON(), nullable=False),
        sa.Column("generated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index(
        "ix_predictive_reports_machine_id", "predictive_reports", ["machine_id"]
    )
    op.create_index(
        "ix_predictive_reports_risk_classification",
        "predictive_reports",
        ["risk_classification"],
    )
    op.create_index(
        "ix_predictive_reports_generated_at", "predictive_reports", ["generated_at"]
    )


def downgrade() -> None:
    op.drop_index("ix_predictive_reports_generated_at", table_name="predictive_reports")
    op.drop_index(
        "ix_predictive_reports_risk_classification", table_name="predictive_reports"
    )
    op.drop_index("ix_predictive_reports_machine_id", table_name="predictive_reports")
    op.drop_table("predictive_reports")
