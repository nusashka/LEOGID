from src.database import Base, int_pk, str_uniq, str_not_null
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import ForeignKey
from datetime import datetime
from src.classifiers.models import AgeCategory

class User(Base):    
    id: Mapped[int_pk]
    email: Mapped[str_uniq | None]
    password_hash: Mapped[str | None]
    nickname: Mapped[str_not_null]
    age_category_id: Mapped[str_not_null] = mapped_column(ForeignKey('age_categories.id'))
    is_guest: Mapped[bool] = mapped_column(default=False, nullable=False)
    email_verified: Mapped[bool] = mapped_column(default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(default=datetime.now)
    last_active_at: Mapped[datetime | None]
    
    age_category: Mapped["AgeCategory"] = relationship(back_populates="users")
    
class UserDevice(Base):
    id: Mapped[int_pk]
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    device_name: Mapped[str | None]
    platform: Mapped[str | None]
    app_version: Mapped[str | None]
    last_sync_at: Mapped[datetime | None]
    first_seen_at: Mapped[datetime] = mapped_column(default=datetime.now)
    
    user: Mapped["User"] = relationship(back_populates="devices")