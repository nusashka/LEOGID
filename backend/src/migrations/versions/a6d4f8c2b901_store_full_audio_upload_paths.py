"""store full audio upload paths

Revision ID: a6d4f8c2b901
Revises: 2b4b0f2f2f0a
Create Date: 2026-06-20 19:30:00.000000

"""
from typing import Sequence, Union

from alembic import op


revision: str = "a6d4f8c2b901"
down_revision: Union[str, Sequence[str], None] = "2b4b0f2f2f0a"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        """
        UPDATE audioes
        SET audio_filepath = 'uploads/audio/' ||
            regexp_replace(replace(audio_filepath, chr(92), '/'), '^.*/', '')
        WHERE audio_filepath IS NOT NULL
          AND btrim(audio_filepath) <> ''
          AND audio_filepath NOT LIKE 'uploads/audio/%'
        """
    )


def downgrade() -> None:
    op.execute(
        """
        UPDATE audioes
        SET audio_filepath = regexp_replace(audio_filepath, '^uploads/audio/', '')
        WHERE audio_filepath LIKE 'uploads/audio/%'
        """
    )
