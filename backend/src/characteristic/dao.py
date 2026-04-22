from sqlalchemy import or_, select

from src.characteristic.model import AnimalCharacteristic, Characteristic
from src.dao.base import BaseDAO
from src.database import with_session


class CharacteristicDAO(BaseDAO):
    model = Characteristic

    @classmethod
    @with_session
    async def get_all_for_zoo(cls, zoo_id: int, include_global: bool = True, session=None):
        stmt = select(cls.model)
        if include_global:
            stmt = stmt.where(or_(cls.model.zoo_id == zoo_id, cls.model.zoo_id.is_(None)))
        else:
            stmt = stmt.where(cls.model.zoo_id == zoo_id)

        stmt = stmt.order_by(cls.model.name.asc(), cls.model.id.asc())
        result = await session.scalars(stmt)
        return result.all()


class AnimalCharacteristicDAO(BaseDAO):
    model = AnimalCharacteristic
