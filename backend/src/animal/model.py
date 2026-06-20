from sqlalchemy import JSON, ForeignKey, func, Index
from sqlalchemy.orm import relationship, Mapped, mapped_column
from src.database import Base, int_pk
from src.zoo.model import Zoo
from src.classifiers.models import Kind
from src.audio.model import Audio
from src.config import settings
from src.media_paths import stored_upload_path
from src.favorites.model  import user_favorite_animals


class Animal(Base):
    id: Mapped[int_pk]
    kind_id: Mapped[int] = mapped_column(ForeignKey('kinds.id', ondelete='CASCADE'))
    name: Mapped[str]
    description_short: Mapped[str | None]
    zoo_id: Mapped[int] = mapped_column(ForeignKey('zooes.id', ondelete="CASCADE"))
    icon_filepath: Mapped[str | None]
    
    zoo: Mapped['Zoo'] = relationship('Zoo', back_populates='animals')
    kind: Mapped['Kind'] = relationship('Kind')
    audios: Mapped[list['Audio']] = relationship(back_populates='animal')
    favorited_by: Mapped[list['User']] = relationship(
        'User',
        secondary=user_favorite_animals,
        back_populates='animals'
    )
    quizzes: Mapped['Quiz'] = relationship(back_populates='animal')
    characteristic_values: Mapped[list['AnimalCharacteristic']] = relationship(
        'AnimalCharacteristic',
        back_populates='animal',
        cascade='all, delete-orphan'
    )
    
    @property
    def icon_url(self):
        # Удобное свойство, которое вернет полный URL до иконки
        if self.icon_filepath:
            return stored_upload_path(settings.ANIMAL_ICONS_DIR, self.icon_filepath)
        return None
    
    __table_args__ = (
        Index(
            'ix_animal_name_trgm',
            'name',
            postgresql_using='gin',
            postgresql_ops={'name': 'gin_trgm_ops'}
        ),
        Index(
            'ix_animal_name_lower',
            'name',
            postgresql_ops={'name': 'text_pattern_ops'}
        )
    )
