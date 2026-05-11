from src.database import Base, int_pk, str_uniq, str_not_null
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import ForeignKey, text
from datetime import datetime
from src.classifiers.models import AgeCategory
from src.userSessions.model import UserSession
from src.animal.model import Animal
from src.zoo.model import Zoo
from src.favorites.model import user_favorite_animals, user_favorite_zooes


class User(Base):    
    id: Mapped[int_pk]
    email: Mapped[str_uniq]
    password: Mapped[str]
    username: Mapped[str_not_null]
    role: Mapped[str_not_null] = mapped_column(server_default=text('user'))
    age_category_id: Mapped[int | None] = mapped_column(ForeignKey('agecategories.id'))
    email_verified: Mapped[bool] = mapped_column(server_default=text("false"), nullable=False)
    last_active_at: Mapped[datetime | None]
    
    age_category: Mapped["AgeCategory"] = relationship(back_populates="users")
    devices: Mapped['UserDevice'] = relationship(back_populates='user')
    sessions: Mapped[list['UserSession']] = relationship(back_populates='user', cascade="all, delete-orphan")
    
    current_zoo_id: Mapped[int | None] = mapped_column(ForeignKey('zooes.id', ondelete='SET NULL'), nullable=True)
    zoo: Mapped['Zoo'] = relationship(back_populates="users", lazy="joined")
    animals: Mapped[list['Animal']] = relationship(
        'Animal',
        secondary=user_favorite_animals,
        back_populates='favorited_by'
    )
    verification_codes: Mapped[list['Verification']] = relationship(
        'Verification',
        back_populates='user',
        cascade="all, delete-orphan"
    )
    quiz_attempts: Mapped[list['QuizAttempt']] = relationship(
        'QuizAttempt', 
        back_populates='user',
        cascade='all, delete-orphan'
    )
    zooes: Mapped[list['Zoo']] = relationship(
        'Zoo',
        secondary=user_favorite_zooes,
        back_populates='favorited_by'
    )


class UserDevice(Base):
    id: Mapped[int_pk]
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    device_name: Mapped[str | None]
    platform: Mapped[str | None]
    app_version: Mapped[str | None]
    last_sync_at: Mapped[datetime | None]
    first_seen_at: Mapped[datetime] = mapped_column(default=datetime.now)
    
    user: Mapped["User"] = relationship(back_populates="devices")
