from sqlalchemy.orm import Mapped
from src.database import Base, int_pk


class Photo(Base):
    id: Mapped[int_pk]
    filename: Mapped[str]
    file_path: Mapped[str]
    description: Mapped[str | None]
    content_type: Mapped[str]
    object_id: Mapped[int]