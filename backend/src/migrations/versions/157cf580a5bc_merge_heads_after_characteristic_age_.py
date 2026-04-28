"""merge heads after characteristic age category

Revision ID: 157cf580a5bc
Revises: 619fd23c5a6a, d2f1a0b9c001
Create Date: 2026-04-28 14:47:39.395361

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '157cf580a5bc'
down_revision: Union[str, Sequence[str], None] = ('619fd23c5a6a', 'd2f1a0b9c001')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
