from src.dao.base import BaseDAO
from src.animal.model import Animal
from src.zoo.dao import ZooDAO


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