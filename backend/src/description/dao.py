from src.dao.base import BaseDAO
from src.description.model import Description
from src.animal.dao import AnimalDAO


class DescriptionDAO(BaseDAO):
    model = Description
    
    @classmethod
    async def get_one_with_relations(cls, id: int):
        """Получить аудио со всеми связями"""
        description = await cls.get_one_by_id(id, "animal", "age_category")
        if description and description.animal_id:
            animal = await AnimalDAO.get_one_with_zoo(description.animal_id)
            description.animal = animal
        return description
    
    @classmethod
    async def get_one_filtered_with_relations(cls, **filter_by):
        """Получить одно описание со всеми связями по фильтрам"""
        description = await cls.get_one("animal", "age_category", **filter_by)
        if description and description.animal_id:
            animal = await AnimalDAO.get_one_with_zoo(description.animal_id)
            description.animal = animal
        return description
    
    @classmethod
    async def get_all_with_relations(cls, **filter_by):
        """Получить все аудио со всеми связями"""
        descriptions = await cls.get_all("animal", "age_category", **filter_by)
        for description in descriptions:
            if description.animal_id:
                animal = await AnimalDAO.get_one_with_zoo(description.animal_id)
                description.animal = animal
        return descriptions