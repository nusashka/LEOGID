from src.database import Base, int_pk
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy import ForeignKey, DateTime, String, Boolean, text
from datetime import datetime
import random
import string


class Verification(Base):
    id: Mapped[int_pk]
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    code: Mapped[str] = mapped_column(String(6), nullable=False, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    is_used: Mapped[bool] = mapped_column(Boolean, server_default=text('false'), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=text('CURRENT_TIMESTAMP'))
    
    user: Mapped['User'] = relationship(back_populates='verification_codes')
    
    @staticmethod
    def generate_code() -> str:
        """Генерирует 6-значный цифровой код"""
        return ''.join(random.choices(string.digits, k=6))
    
    def is_expired(self) -> bool:
        """Проверяет, истек ли код"""
        from datetime import datetime
        return datetime.utcnow() > self.expires_at