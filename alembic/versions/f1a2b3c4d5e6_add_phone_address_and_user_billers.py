"""add phone/address to users and user_billers join table

Revision ID: f1a2b3c4d5e6
Revises: eeaa6e577d27
Create Date: 2026-06-15 21:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


# revision identifiers, used by Alembic.
revision: str = 'f1a2b3c4d5e6'
down_revision: Union[str, Sequence[str], None] = 'eeaa6e577d27'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column('users', sa.Column('phone', sa.String(length=30), nullable=True))
    op.add_column('users', sa.Column('address', sa.String(length=255), nullable=True))
    op.create_table(
        'user_billers',
        sa.Column('user_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('biller_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id']),
        sa.ForeignKeyConstraint(['biller_id'], ['billers.id']),
        sa.PrimaryKeyConstraint('user_id', 'biller_id'),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('user_billers')
    op.drop_column('users', 'address')
    op.drop_column('users', 'phone')
