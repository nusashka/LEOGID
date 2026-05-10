"""animal characteristics age category

Revision ID: d2f1a0b9c001
Revises: a1c4b6f2d9e0
Create Date: 2026-04-28 15:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd2f1a0b9c001'
down_revision: Union[str, Sequence[str], None] = 'a1c4b6f2d9e0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('animal_characteristics', sa.Column('age_category_id', sa.Integer(), nullable=True))
    op.create_foreign_key(
        'fk_animal_characteristics_age_category_id',
        'animal_characteristics',
        'agecategories',
        ['age_category_id'],
        ['id'],
        ondelete='RESTRICT',
    )

    op.execute(
        sa.text(
            """
            UPDATE animal_characteristics
            SET age_category_id = (
                SELECT id FROM agecategories ORDER BY CAST(code AS INTEGER), id LIMIT 1
            )
            WHERE age_category_id IS NULL
            """
        )
    )

    op.alter_column('animal_characteristics', 'age_category_id', nullable=False)

    op.drop_constraint('uq_animal_characteristics_pair', 'animal_characteristics', type_='unique')
    op.create_unique_constraint(
        'uq_animal_characteristics_age_pair',
        'animal_characteristics',
        ['animal_id', 'characteristic_id', 'age_category_id'],
    )
    op.create_index('ix_animal_characteristics_age_category_id', 'animal_characteristics', ['age_category_id'], unique=False)


def downgrade() -> None:
    op.drop_index('ix_animal_characteristics_age_category_id', table_name='animal_characteristics')
    op.drop_constraint('uq_animal_characteristics_age_pair', 'animal_characteristics', type_='unique')
    op.create_unique_constraint(
        'uq_animal_characteristics_pair',
        'animal_characteristics',
        ['animal_id', 'characteristic_id'],
    )
    op.drop_constraint('fk_animal_characteristics_age_category_id', 'animal_characteristics', type_='foreignkey')
    op.drop_column('animal_characteristics', 'age_category_id')
