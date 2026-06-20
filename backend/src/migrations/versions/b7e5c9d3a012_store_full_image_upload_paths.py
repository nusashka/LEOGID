"""store full image upload paths

Revision ID: b7e5c9d3a012
Revises: a6d4f8c2b901
Create Date: 2026-06-20 20:10:00.000000

"""
from typing import Sequence, Union

from alembic import op


revision: str = "b7e5c9d3a012"
down_revision: Union[str, Sequence[str], None] = "a6d4f8c2b901"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _prefix_column(table: str, column: str, directory: str) -> None:
    op.execute(
        f"""
        UPDATE {table}
        SET {column} = 'uploads/{directory}/' ||
            regexp_replace(replace({column}, chr(92), '/'), '^.*/', '')
        WHERE {column} IS NOT NULL AND btrim({column}) <> ''
        """
    )


def upgrade() -> None:
    _prefix_column("animals", "icon_filepath", "animal_icons")
    _prefix_column("zooes", "icon_filepath", "zoo_icons")
    _prefix_column("quizzes", "icon_filepath", "quiz_icons")
    _prefix_column("characteristics", "icon_filepath", "characteristic_icons")

    op.execute(
        """
        UPDATE photoes
        SET file_path = 'uploads/photos/' || content_type || '/' ||
            regexp_replace(replace(file_path, chr(92), '/'), '^.*/', '')
        WHERE file_path IS NOT NULL AND btrim(file_path) <> ''
        """
    )

    op.execute(
        """
        UPDATE zooes
        SET gallery = (
            SELECT coalesce(
                json_agg(
                    CASE
                        WHEN regexp_replace(replace(item, chr(92), '/'), '^.*/', '') LIKE '%_gallery_%'
                            THEN 'uploads/photos/'
                        ELSE 'uploads/zoo_icons/'
                    END ||
                    regexp_replace(replace(item, chr(92), '/'), '^.*/', '')
                ),
                '[]'::json
            )
            FROM json_array_elements_text(gallery) AS item
        )
        WHERE gallery IS NOT NULL
        """
    )


def downgrade() -> None:
    for table, column in (
        ("animals", "icon_filepath"),
        ("zooes", "icon_filepath"),
        ("quizzes", "icon_filepath"),
        ("characteristics", "icon_filepath"),
    ):
        op.execute(
            f"""
            UPDATE {table}
            SET {column} = regexp_replace({column}, '^.*/', '')
            WHERE {column} IS NOT NULL
            """
        )

    op.execute(
        """
        UPDATE photoes
        SET file_path = content_type || '/' || regexp_replace(file_path, '^.*/', '')
        WHERE file_path IS NOT NULL
        """
    )

    op.execute(
        """
        UPDATE zooes
        SET gallery = (
            SELECT coalesce(json_agg(regexp_replace(item, '^.*/', '')), '[]'::json)
            FROM json_array_elements_text(gallery) AS item
        )
        WHERE gallery IS NOT NULL
        """
    )
