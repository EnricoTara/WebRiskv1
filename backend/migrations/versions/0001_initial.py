"""initial schema

Revision ID: 0001_initial
Revises:
Create Date: 2026-04-20 00:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "0001_initial"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # ---------- Enums ----------
    # Note: enums are created implicitly by op.create_table; no explicit .create() needed.
    threat_type_enum = postgresql.ENUM(
        "MALWARE",
        "SOCIAL_ENGINEERING",
        "UNWANTED_SOFTWARE",
        "POTENTIALLY_HARMFUL_APPLICATION",
        "EXTENDED_COVERAGE",
        name="threat_type",
        create_type=False,
    )

    submission_status_enum = postgresql.ENUM(
        "SUBMITTED",
        "PENDING",
        "APPROVED",
        "REJECTED",
        "AUTO_BLOCKED",
        name="submission_status",
        create_type=False,
    )

    submission_priority_enum = postgresql.ENUM(
        "NORMAL", "HIGH", name="submission_priority", create_type=False
    )

    submission_source_enum = postgresql.ENUM(
        "PORTAL", "API", "SIEM", name="submission_source", create_type=False
    )

    user_role_enum = postgresql.ENUM(
        "JUNIOR_ANALYST",
        "SECURITY_ANALYST",
        "SENIOR_ANALYST",
        "IR_ENGINEER",
        "IR_LEAD",
        "ADMIN",
        name="user_role",
        create_type=False,
    )

    # Create enums explicitly (single source of truth, before table creation)
    for enum in [
        threat_type_enum,
        submission_status_enum,
        submission_priority_enum,
        submission_source_enum,
        user_role_enum,
    ]:
        enum.create(op.get_bind(), checkfirst=True)

    # ---------- users ----------
    op.create_table(
        "users",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("email", sa.String(255), nullable=False, unique=True, index=True),
        sa.Column("name", sa.String(128), nullable=False),
        sa.Column("role", user_role_enum, nullable=False, server_default="SECURITY_ANALYST"),
        sa.Column("is_active", sa.Boolean, nullable=False, server_default=sa.true()),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )

    # ---------- submissions ----------
    op.create_table(
        "submissions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("url", sa.Text, nullable=False, index=True),
        sa.Column("threat_type", threat_type_enum, nullable=True),
        sa.Column(
            "priority",
            submission_priority_enum,
            nullable=False,
            server_default="NORMAL",
        ),
        sa.Column(
            "status",
            submission_status_enum,
            nullable=False,
            server_default="SUBMITTED",
            index=True,
        ),
        sa.Column(
            "source",
            submission_source_enum,
            nullable=False,
            server_default="PORTAL",
        ),
        sa.Column("notes", sa.Text, nullable=True),
        sa.Column("confidence", sa.Float, nullable=True),
        sa.Column("submitter_name", sa.String(128), nullable=False),
        sa.Column("submitter_role", sa.String(64), nullable=True),
        sa.Column("operation_id", sa.String(256), nullable=True, unique=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("review_notes", sa.Text, nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )


def downgrade() -> None:
    op.drop_table("submissions")
    op.drop_table("users")
    for enum_name in [
        "submission_source",
        "submission_priority",
        "submission_status",
        "threat_type",
        "user_role",
    ]:
        op.execute(f"DROP TYPE IF EXISTS {enum_name}")
