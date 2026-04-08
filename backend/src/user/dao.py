from src.dao.base import BaseDAO
from src.user.models import User, user_favorite_animals
from src.animal.model import Animal
from src.database import with_session
from sqlalchemy import select, delete, insert
from sqlalchemy.exc import IntegrityError
from fastapi import HTTPException, status

class UserDAO(BaseDAO):
    model = User
    
    @classmethod
    @with_session
    async def add_favorite(cls, session, animal_id: int, user_id: int):
        try:
            stmt = insert(user_favorite_animals).values(
                user_id=user_id,
                animal_id=animal_id
            )
            await session.execute(stmt)
            await session.commit()
        except IntegrityError:
            await session.rollback()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Animal already in favorites"
            )
        
        return {"message": "Animal added to favorites", 'ok': True}
    
    @classmethod
    @with_session
    async def remove_favorite(cls, session, animal_id: int, user_id: int):
        """Удалить животное из избранного"""
        stmt = delete(user_favorite_animals).where(
            user_favorite_animals.c.user_id == user_id,
            user_favorite_animals.c.animal_id == animal_id
        )
        result = await session.execute(stmt)
        await session.commit()
        
        if result.rowcount == 0:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Animal not in favorites"
            )
        
        return {"message": "Animal removed from favorites"}
    
    @classmethod
    @with_session
    async def get_favorites(cls, session, user_id: int, *relations):
        """Получить всех избранных животных пользователя"""
        # Проверяем существование пользователя
        user = await session.get(User, user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )
        
        # Получаем пользователя с загрузкой избранных животных
        query = select(User).where(User.id == user_id)
        
        result = await session.scalars(query)
        user = result.one()
        
        # Загружаем избранных животных
        await session.refresh(user, ['favorite_animals'])
        
        return user.favorite_animals
    
    @classmethod
    @with_session
    async def is_favorite(cls, session, animal_id: int, user_id: int) -> bool:
        """Проверить, находится ли животное в избранном у пользователя"""
        stmt = select(user_favorite_animals).where(
            user_favorite_animals.c.user_id == user_id,
            user_favorite_animals.c.animal_id == animal_id
        )
        result = await session.execute(stmt)
        return result.first() is not None