"""ageCategory code is int now

Revision ID: 5d8d2ba9b1e1
Revises: 0636d33b9b5e
Create Date: 2026-04-17 17:18:10.958541

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '5d8d2ba9b1e1'
down_revision: Union[str, Sequence[str], None] = '0636d33b9b5e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_check_constraint(
        "ck_age_category_code_numeric",
        "agecategories",
        "code ~ '^[0-9]+$'"
    )
    pass
    # ### end Alembic commands ###


def downgrade() -> None:
    op.drop_constraint(
        "ck_age_category_code_numeric",
        "agecategories",
        type_="check"
    )
    pass
    # ### end Alembic commands ###
