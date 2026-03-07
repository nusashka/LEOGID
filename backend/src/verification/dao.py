from src.dao.base import BaseDAO
from src.verification.model import Verification
from src.user.models import User
from src.database import with_session
from sqlalchemy import select, delete, update, and_
from datetime import datetime


class VerificationDAO(BaseDAO):
    model = Verification
    @classmethod
    @with_session
    async def create_code(cls, session, user_id: int, code: str, expires_at: datetime) -> Verification:
        """Создает запись о коде подтверждения в БД"""
        new_code = cls.model(
            user_id=user_id,
            code=code,
            expires_at=expires_at,
            is_used=False
        )
        session.add(new_code)
        await session.commit()
        await session.refresh(new_code)
        return new_code
    
    @classmethod
    @with_session
    async def get_active_code(cls, session, user_id: int) -> Verification | None:
        """Получает активный код пользователя из БД"""
        query = select(cls.model).where(
            and_(
                cls.model.user_id == user_id,
                cls.model.is_used == False
            )
        ).order_by(cls.model.created_at.desc())
        
        result = await session.execute(query)
        return result.scalar_one_or_none()
    
    @classmethod
    @with_session
    async def get_code_by_value(cls, session, user_id: int, code: str) -> Verification | None:
        """Получает конкретный код пользователя по значению"""
        query = select(cls.model).where(
            and_(
                cls.model.user_id == user_id,
                cls.model.code == code,
                cls.model.is_used == False
            )
        )
        result = await session.execute(query)
        return result.scalar_one_or_none()
    
    @classmethod
    @with_session
    async def deactivate_all_user_codes(cls, session, user_id: int) -> int:
        """Деактивирует все коды пользователя"""
        stmt = update(cls.model).where(
            and_(
                cls.model.user_id == user_id,
                cls.model.is_used == False
            )
        ).values(is_used=True)
        
        result = await session.execute(stmt)
        await session.commit()
        return result.rowcount
    
    @classmethod
    @with_session
    async def mark_code_as_used(cls, session, code_id: int) -> None:
        """Помечает конкретный код как использованный"""
        stmt = update(cls.model).where(cls.model.id == code_id).values(is_used=True)
        await session.execute(stmt)
        await session.commit()
    
    @classmethod
    @with_session
    async def cleanup_expired_codes(cls, session) -> int:
        """Удаляет все истекшие коды (или помечает как использованные)"""
        stmt = update(cls.model).where(
            and_(
                cls.model.expires_at <= datetime.utcnow(),
                cls.model.is_used == False
            )
        ).values(is_used=True)
        
        result = await session.execute(stmt)
        await session.commit()
        return result.rowcount
    
    @classmethod
    @with_session
    async def update_user_verification_status(cls, session, user_id: int, verified: bool) -> None:
        """Обновляет статус подтверждения email пользователя"""
        user = await session.get(User, user_id)
        if user:
            user.email_verified = verified
            await session.commit()