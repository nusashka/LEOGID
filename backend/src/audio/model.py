from sqlalchemy import JSON, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship, Mapped, mapped_column
from src.database import Base, int_pk


class Audio(Base):
    __table_args__ = (
        UniqueConstraint('animal_id', 'age_category_id', name='uq_audio_animal_age_category'),
    )
    
    id: Mapped[int_pk]
    animal_id: Mapped[int] = mapped_column(ForeignKey('animals.id', ondelete='CASCADE'))
    name: Mapped[str]
    age_category_id: Mapped[int] = mapped_column(
        ForeignKey('agecategories.id', ondelete='RESTRICT'),
        nullable=False,
    )
    description: Mapped[str | None]
    audio_filepath: Mapped[str | None]
    order: Mapped[int | None] = mapped_column(default=0)  # Порядок воспроизведения
    age_category: Mapped["AgeCategory"] = relationship('AgeCategory')
    animal: Mapped['Animal'] = relationship('Animal', back_populates='audios')