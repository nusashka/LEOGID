from sqlalchemy import ForeignKey
from src.database import Base, int_pk
from datetime import datetime
from sqlalchemy.orm import Mapped, mapped_column, relationship


class UserSession(Base):
    id: Mapped[int_pk]
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id', ondelete="CASCADE"))
    refresh_token: Mapped[str]
    device_info: Mapped[str]
    created_at: Mapped[datetime]
    
    user: Mapped['User'] = relationship("User", back_populates='sessions')