from src.dao.base import BaseDAO
from src.audio.model import Audio
from src.animal.dao import AnimalDAO


class AudioDAO(BaseDAO):
    model = Audio
    
    @classmethod
    async def get_one_with_relations(cls, id: int):
        """Получить аудио со всеми связями"""
        audio = await cls.get_one_by_id(id, "animal", "age_category")
        if audio and audio.animal_id:
            animal = await AnimalDAO.get_one_with_zoo(audio.animal_id)
            audio.animal = animal
        return audio
    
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
        audios = await cls.get_all("animal", "age_category", **filter_by)
        for audio in audios:
            if audio.animal_id:
                animal = await AnimalDAO.get_one_with_zoo(audio.animal_id)
                audio.animal = animal
        return audios