from sqlalchemy import JSON, ForeignKey
from sqlalchemy.orm import relationship, Mapped, mapped_column
from src.database import Base, int_pk
from src.classifiers.models import City, Street, House
from src.config import settings
from src.media_paths import stored_upload_path
from src.favorites.model import user_favorite_zooes


class Zoo(Base):
    id: Mapped[int_pk]
    name: Mapped[str]
    phone_num: Mapped[str]
    contact_info: Mapped[dict | None] = mapped_column(JSON)
    description: Mapped[str | None]
    city_id: Mapped[int] = mapped_column(ForeignKey('cities.id', ondelete="CASCADE"))
    street_id: Mapped[int] = mapped_column(ForeignKey('streets.id', ondelete="CASCADE"))
    house_id: Mapped[int] = mapped_column(ForeignKey('houses.id', ondelete="CASCADE"))
    icon_filepath: Mapped[str | None]
    gallery: Mapped[list[str] | None] = mapped_column(JSON, default=list)
    
    city: Mapped['City'] = relationship('City')
    street: Mapped['Street'] = relationship('Street')
    house: Mapped['House'] = relationship('House')
    animals: Mapped[list['Animal']] = relationship("Animal", back_populates='zoo')
    
    latitude: Mapped[float] = mapped_column(nullable=False)
    longitude: Mapped[float] = mapped_column(nullable=False)
    
    users: Mapped['User'] = relationship("User", back_populates="zoo")
    favorited_by: Mapped[list['User']] = relationship(
        'User',
        secondary=user_favorite_zooes,
        back_populates='zooes'
    )
    
    @property
    def icon_url(self):
        # Удобное свойство, которое вернет полный URL до иконки
        if self.icon_filepath:
            return stored_upload_path(settings.ZOO_ICONS_DIR, self.icon_filepath)
        return None
    
    @property
    def gallery_urls(self):
        # Все URL фото галереи
        if self.gallery:
            return [stored_upload_path(settings.PHOTOS_STORAGE_DIR, fp) for fp in self.gallery]
        return []
