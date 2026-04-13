from sqlalchemy import JSON, ForeignKey
from sqlalchemy.orm import relationship, Mapped, mapped_column
from src.database import Base, int_pk


class Audio(Base):
    id: Mapped[int_pk]
    animal_id: Mapped[int] = mapped_column(ForeignKey('animals.id', ondelete='CASCADE'))
    name: Mapped[str]
    age_category_id: Mapped[int] = mapped_column(
        ForeignKey('agecategories.id', ondelete='RESTRICT'),
        nullable=False, unique=True
    )
    description: Mapped[str | None]
    audio_filepath: Mapped[str | None]
    order: Mapped[int | None] = mapped_column(default=0)  # Порядок воспроизведения
    
    animal: Mapped['Animal'] = relationship('Animal', back_populates='audios')