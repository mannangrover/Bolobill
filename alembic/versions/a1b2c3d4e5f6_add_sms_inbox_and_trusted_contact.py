"""Add the SMS inbox, sender trust verdicts, and the trusted family contact.

Revision ID: a1b2c3d4e5f6
Revises: f1a2b3c4d5e6
Create Date: 2026-11-29
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "a1b2c3d4e5f6"
down_revision: Union[str, Sequence[str], None] = "f1a2b3c4d5e6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "sms_messages",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False
        ),
        sa.Column("sender_id", sa.String(length=40), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("received_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "biller_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("billers.id"), nullable=True
        ),
        sa.Column("parsed_amount", sa.Numeric(12, 2), nullable=True),
        sa.Column("parsed_due_date", sa.Date(), nullable=True),
        sa.Column(
            "sender_trusted", sa.Boolean(), nullable=False, server_default=sa.false()
        ),
        sa.Column("trust_reason", sa.String(length=255), nullable=True),
        sa.Column("status", sa.String(length=30), nullable=False, server_default="NEW"),
        sa.Column(
            "bill_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("bills.id"), nullable=True
        ),
        sa.Column("extra", postgresql.JSONB(), nullable=True),
    )
    op.create_index("ix_sms_messages_user_id", "sms_messages", ["user_id"])
    op.create_index("ix_sms_messages_received_at", "sms_messages", ["received_at"])

    op.add_column("users", sa.Column("trusted_contact_name", sa.String(length=120), nullable=True))
    op.add_column("users", sa.Column("trusted_contact_phone", sa.String(length=30), nullable=True))
    op.add_column(
        "users",
        sa.Column(
            "preferred_language", sa.String(length=10), nullable=False, server_default="hi"
        ),
    )

    op.add_column(
        "approvals",
        sa.Column(
            "approver_kind", sa.String(length=30), nullable=False, server_default="ACCOUNT_HOLDER"
        ),
    )
    op.add_column("approvals", sa.Column("notified_contact", sa.String(length=160), nullable=True))


def downgrade() -> None:
    op.drop_column("approvals", "notified_contact")
    op.drop_column("approvals", "approver_kind")
    op.drop_column("users", "preferred_language")
    op.drop_column("users", "trusted_contact_phone")
    op.drop_column("users", "trusted_contact_name")
    op.drop_index("ix_sms_messages_received_at", table_name="sms_messages")
    op.drop_index("ix_sms_messages_user_id", table_name="sms_messages")
    op.drop_table("sms_messages")
