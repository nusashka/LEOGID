from sqlalchemy import select, exists
from fastapi import HTTPException, status
from src.database import with_session
from .dao import ClassifierDAO
from src.exceptions import ForbiddenException


class ClassifierLogic(ClassifierDAO):
    @classmethod
    @with_session
    async def create(cls, session, user: str, **values):
        if not user.role == 'admin':
            raise ForbiddenException
        values["code"] = str(values["code"])
        stmt = select(exists().where(cls.model.code == values["code"]))
        exists_code = await session.scalar(stmt)

        if exists_code:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Код уже существует"
            )

        return await cls.add(**values)

    @classmethod
    @with_session
    async def update_classifier(cls, session, user: str, id: int, **values):
        if not user.role == 'admin':
            raise ForbiddenException
        
        if not values:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Нет полей для обновления"
            )

        classifier = await cls.get_one_or_none_by_id(id=id)

        if not classifier:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Запись не найдена"
            )

        if "code" in values and values["code"] is not None:
            values["code"] = str(values["code"])

        return await cls.update(id=id, **values)
    
    @classmethod
    async def delete_classifier(cls, user: str, id: int):
        if not user.role == 'admin':
            raise ForbiddenException
        return await cls.delete(id=id)

    @classmethod
    async def delete_classifiers(cls, user: str, ids: list[int]):
        if not user.role == 'admin':
            raise ForbiddenException
        deleted_count = await cls.delete_many(ids=ids)
        return {"message": f"Удалено записей классификатора: {deleted_count}", "deleted_count": deleted_count}

    @classmethod
    async def delete_all_classifiers(cls, user: str):
        if not user.role == 'admin':
            raise ForbiddenException
        deleted_count = await cls.delete_all()
        return {"message": f"Удалено записей классификатора: {deleted_count}", "deleted_count": deleted_count}
