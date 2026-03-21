from sqlalchemy import delete, insert, select
from fastapi import HTTPException, status
from sqlalchemy.exc import SQLAlchemyError
from src.database import with_session, Base
from src.favorites.model import user_favorite_animals
from src.animal.dao import AnimalDAO

class FavoritesDAO:
    @with_session
    async def add_to_fav(user_id: int, animal_id: int, session):
        stmt = insert(user_favorite_animals).values(
            user_id=user_id,
            animal_id=animal_id
        )
        result = await session.execute(stmt)
        try:
            await session.commit()
        except SQLAlchemyError as e:
            await session.rollback()
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
        return {'message': 'ok', "data": result}
    
    @with_session
    async def del_from_fav(user_id: int, animal_id: int, session):
        stmt = delete(user_favorite_animals).where(
            user_favorite_animals.c.user_id == user_id,
            user_favorite_animals.c.animal_id == animal_id
        )
        result = await session.execute(stmt)
        try: 
            await session.commit()
        except SQLAlchemyError as e:
            await session.rollback()
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
        return {'message': 'ok', "deleted": result.rowcount > 0}
        
    @with_session
    async def get_fav(user_id: int, session):
        fav_stmt = select(user_favorite_animals.c.animal_id).where(
            user_favorite_animals.c.user_id == user_id
        )
        fav_result = await session.execute(fav_stmt)
        favorite_ids = [row[0] for row in fav_result.fetchall()]
        
        favorites = []
        for animal_id in favorite_ids:
            animal = await AnimalDAO.get_one_with_zoo(animal_id)
            if animal:
                favorites.append(animal)
        
        return {
            'message': 'ok',
            'favorites': favorites
        }