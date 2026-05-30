from sqlalchemy import delete, exists, insert, select
from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import selectinload
from src.database import with_session
from src.favorites.model import user_favorite_animals, user_favorite_zooes
from src.animal.model import Animal
from src.zoo.model import Zoo

class FavoritesDAO:
    @with_session
    async def add_to_fav(user_id: int, animal_id: int, session):
        animal_exists = await session.scalar(
            select(exists().where(Animal.id == animal_id))
        )
        if not animal_exists:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Животное не найдено"
            )
        
        stmt = insert(user_favorite_animals).values(
            user_id=user_id,
            animal_id=animal_id
        )
        try:
            result = await session.execute(stmt)
            await session.commit()
        except IntegrityError:
            await session.rollback()
            return {'message': 'already_exists'}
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
    async def del_animals_from_fav(user_id: int, animal_ids: list[int], session):
        if not animal_ids:
            return {'message': 'ok', "deleted_count": 0}

        stmt = delete(user_favorite_animals).where(
            user_favorite_animals.c.user_id == user_id,
            user_favorite_animals.c.animal_id.in_(animal_ids)
        )
        result = await session.execute(stmt)
        try:
            await session.commit()
        except SQLAlchemyError as e:
            await session.rollback()
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
        return {'message': 'ok', "deleted_count": result.rowcount}

    @with_session
    async def del_all_animals_from_fav(user_id: int, session):
        stmt = delete(user_favorite_animals).where(
            user_favorite_animals.c.user_id == user_id
        )
        result = await session.execute(stmt)
        try:
            await session.commit()
        except SQLAlchemyError as e:
            await session.rollback()
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
        return {'message': 'ok', "deleted_count": result.rowcount}
        
    @with_session
    async def get_fav(user_id: int, session):
        stmt = (
            select(Animal)
            .join(user_favorite_animals, user_favorite_animals.c.animal_id == Animal.id)
            .where(user_favorite_animals.c.user_id == user_id)
            .options(
                selectinload(Animal.kind),
                selectinload(Animal.zoo).selectinload(Zoo.city),
                selectinload(Animal.zoo).selectinload(Zoo.street),
                selectinload(Animal.zoo).selectinload(Zoo.house),
            )
        )
        result = await session.execute(stmt)
        
        return {'message': 'ok', 'favorites': result.scalars().all()}

    async def get_fav_animals_by_zoo(user_id: int):
        animals_response = await FavoritesDAO.get_fav(user_id=user_id)
        grouped_by_zoo = {}

        for animal in animals_response["favorites"]:
            zoo = animal.zoo
            if zoo.id not in grouped_by_zoo:
                grouped_by_zoo[zoo.id] = {"zoo": zoo, "animals": []}
            grouped_by_zoo[zoo.id]["animals"].append(animal)

        return {'message': 'ok', 'favorites': list(grouped_by_zoo.values())}

    @with_session
    async def add_zoo_to_fav(user_id: int, zoo_id: int, session):
        zoo_exists = await session.scalar(
            select(exists().where(Zoo.id == zoo_id))
        )
        if not zoo_exists:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Зоопарк не найден"
            )

        stmt = insert(user_favorite_zooes).values(
            user_id=user_id,
            zoo_id=zoo_id
        )
        try:
            result = await session.execute(stmt)
            await session.commit()
        except IntegrityError:
            await session.rollback()
            return {'message': 'already_exists'}
        except SQLAlchemyError as e:
            await session.rollback()
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
        return {'message': 'ok', "data": result}

    @with_session
    async def del_zoo_from_fav(user_id: int, zoo_id: int, session):
        stmt = delete(user_favorite_zooes).where(
            user_favorite_zooes.c.user_id == user_id,
            user_favorite_zooes.c.zoo_id == zoo_id
        )
        result = await session.execute(stmt)
        try:
            await session.commit()
        except SQLAlchemyError as e:
            await session.rollback()
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
        return {'message': 'ok', "deleted": result.rowcount > 0}

    @with_session
    async def del_zooes_from_fav(user_id: int, zoo_ids: list[int], session):
        if not zoo_ids:
            return {'message': 'ok', "deleted_count": 0}

        stmt = delete(user_favorite_zooes).where(
            user_favorite_zooes.c.user_id == user_id,
            user_favorite_zooes.c.zoo_id.in_(zoo_ids)
        )
        result = await session.execute(stmt)
        try:
            await session.commit()
        except SQLAlchemyError as e:
            await session.rollback()
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
        return {'message': 'ok', "deleted_count": result.rowcount}

    @with_session
    async def del_all_zooes_from_fav(user_id: int, session):
        stmt = delete(user_favorite_zooes).where(
            user_favorite_zooes.c.user_id == user_id
        )
        result = await session.execute(stmt)
        try:
            await session.commit()
        except SQLAlchemyError as e:
            await session.rollback()
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
        return {'message': 'ok', "deleted_count": result.rowcount}

    @with_session
    async def get_fav_zooes(user_id: int, session):
        stmt = (
            select(Zoo)
            .join(user_favorite_zooes, user_favorite_zooes.c.zoo_id == Zoo.id)
            .where(user_favorite_zooes.c.user_id == user_id)
            .options(
                selectinload(Zoo.city),
                selectinload(Zoo.street),
                selectinload(Zoo.house),
            )
        )
        result = await session.execute(stmt)
        return {'message': 'ok', 'favorites': result.scalars().all()}

    async def get_fav_summary(user_id: int):
        zooes_response = await FavoritesDAO.get_fav_zooes(user_id=user_id)
        animals_response = await FavoritesDAO.get_fav_animals_by_zoo(user_id=user_id)

        return {
            'message': 'ok',
            'zooes': zooes_response['favorites'],
            'animals_by_zoo': animals_response['favorites'],
        }
