"""characteristics and animal values

Revision ID: a1c4b6f2d9e0
Revises: 25556ea88eec
Create Date: 2026-04-21 12:10:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a1c4b6f2d9e0'
down_revision: Union[str, Sequence[str], None] = '25556ea88eec'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        'characteristics',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('name', sa.String(), nullable=False),
        sa.Column('unit', sa.String(), nullable=True),
        sa.Column('icon_filepath', sa.String(), nullable=True),
        sa.Column('zoo_id', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['zoo_id'], ['zooes.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('name', 'zoo_id', name='uq_characteristics_name_zoo_id')
    )
    op.create_index('ix_characteristics_name', 'characteristics', ['name'], unique=False)

    op.create_table(
        'animal_characteristics',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('animal_id', sa.Integer(), nullable=False),
        sa.Column('characteristic_id', sa.Integer(), nullable=False),
        sa.Column('value', sa.String(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['animal_id'], ['animals.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['characteristic_id'], ['characteristics.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('animal_id', 'characteristic_id', name='uq_animal_characteristics_pair')
    )
    op.create_index('ix_animal_characteristics_animal_id', 'animal_characteristics', ['animal_id'], unique=False)
    op.create_index('ix_animal_characteristics_characteristic_id', 'animal_characteristics', ['characteristic_id'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('ix_animal_characteristics_characteristic_id', table_name='animal_characteristics')
    op.drop_index('ix_animal_characteristics_animal_id', table_name='animal_characteristics')
    op.drop_table('animal_characteristics')

    op.drop_index('ix_characteristics_name', table_name='characteristics')
    op.drop_table('characteristics')
