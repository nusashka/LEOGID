from fastapi import HTTPException, status
from sqlalchemy import and_, case, func, or_, select
from sqlalchemy.exc import SQLAlchemyError
from src.database import with_session
from src.dao.base import BaseDAO
from src.animal.model import Animal
from src.zoo.dao import ZooDAO
from src.classifiers.models import Kind


class AnimalDAO(BaseDAO):
    model = Animal
    
    @classmethod
    async def get_one_with_zoo(cls, id: int):
        animal = await cls.get_one_by_id(
            id, "kind"
        )
        if animal and animal.zoo_id:
            zoo = await ZooDAO.get_one_by_id(animal.zoo_id, "house", "street", "city")
            animal.zoo = zoo
        return animal

    @classmethod
    async def get_all_with_zoo(cls, **filter_by):
        animals = await cls.get_all(
            "kind", **filter_by
        )
        for animal in animals:
            if animal.zoo_id:
                zoo = await ZooDAO.get_one_by_id(animal.zoo_id, "house", "street", "city")
                animal.zoo = zoo
        return animals
    
    @with_session
    async def search(query: str, limit: int, session):
        normalized = query.strip().lower()
        words = normalized.split()
        
        conditions = [
            func.lower(Animal.name).ilike(f"%{normalized}%"),
            func.similarity(func.lower(Animal.name), normalized) > 0.3,
            func.lower(Kind.name).ilike(f"%{normalized}%"),
            func.similarity(func.lower(Kind.name), normalized) > 0.3,
        ]
        
        if len(words) >= 2:
            conditions.extend([
                and_(
                    func.lower(Animal.name).ilike(f"%{words[0]}%"),
                    func.lower(Kind.name).ilike(f"%{words[1]}%")
                ),
                and_(
                    func.lower(Animal.name).ilike(f"%{words[1]}%"),
                    func.lower(Kind.name).ilike(f"%{words[0]}%")
                )
            ])
        
        stmt = (
            select(Animal).join(Kind)
            .filter(or_(*conditions))
            .order_by(
                case((func.lower(Animal.name) == normalized, 5), else_=0).desc(),
                case((func.lower(Kind.name) == normalized, 4), else_=0).desc(),
                func.similarity(func.lower(Animal.name), normalized).desc(),
                func.length(Animal.name).asc()
            )
            .limit(limit)
        )

        try:
            result = await session.execute(stmt)
            animals = result.scalars().all()
            return animals
        except SQLAlchemyError as e:
            await session.rollback()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Ошибка поиска: {str(e)}"
            )