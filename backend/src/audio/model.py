from sqlalchemy import JSON, ForeignKey
from sqlalchemy.orm import relationship, Mapped, mapped_column
from src.database import Base, int_pk


class Audio(Base):
    id: Mapped[int_pk]
    animal_id: Mapped[int] = mapped_column(ForeignKey('animals.id', ondelete='CASCADE'))
    name: Mapped[str]
    age_category_id: Mapped[int] = mapped_column(
        ForeignKey('agecategories.id', ondelete='RESTRICT'),
        nullable=False
    )
    description: Mapped[dict | None] = mapped_column(JSON)
    description_short: Mapped[str | None]
    audio_filepath: Mapped[str | None]
    duration: Mapped[int | None]  # Длительность в секундах
    file_size: Mapped[int | None]  # Размер файла в байтах
    bitrate: Mapped[int | None]  # Битрейт в kbps
    order: Mapped[int | None] = mapped_column(default=0)  # Порядок воспроизведения
    
    animal: Mapped['Animal'] = relationship('Animal', back_populates='audios')