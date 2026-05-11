"""user favorite zooes

Revision ID: 2b4b0f2f2f0a
Revises: b69c49c487b2
Create Date: 2026-05-11 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '2b4b0f2f2f0a'
down_revision: Union[str, Sequence[str], None] = 'b69c49c487b2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'user_favorite_zooes',
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('zoo_id', sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['zoo_id'], ['zooes.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('user_id', 'zoo_id'),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('user_favorite_zooes')
