import os
import uuid
from typing import Optional, list
from fastapi import UploadFile, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from src.audio.dao import AudioDAO
from src.audio.schemas import AddAudio, UpdateAudio, GetAudio, AudioList
from src.animal.dao import AnimalDAO
from src.classifiers.dao import ClassifierDAO
from src.classifiers.models import AgeCategory
from src.config import settings


class AudioService(AudioDAO):
    @classmethod
    async def get_audio(cls, audio_id: int) -> Optional[GetAudio]:
        """Получить аудио по ID"""
        audio = await cls.get_one_by_id(
            audio_id, 
            session=cls.session,
            *['animal', 'age_category']
        )
        if not audio:
            return None
        
        return cls._to_get_schema(audio)
    
    @classmethod
    async def get_audios_by_animal(
        cls, 
        animal_id: int,
        skip: int = 0,
        limit: int = 100
    ) -> list[GetAudio]:
        """Получить все аудио для животного"""
        # Проверяем существование животного
        animal = await AnimalDAO.get_one_by_id(animal_id, session=cls.session)
        if not animal:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Animal with id {animal_id} not found"
            )
        
        # Получаем аудио с подгрузкой связей
        audios = await cls.get_all(
            session=cls.session,
            *['animal', 'age_category'],
            animal_id=animal_id
        )
        
        # Применяем пагинацию вручную (так как get_all не поддерживает пагинацию)
        audios = audios[skip:skip + limit]
        
        return [cls._to_get_schema(audio) for audio in audios]
    
    @classmethod
    async def get_audios_by_age_category(
        cls,
        age_category_id: int,
        skip: int = 0,
        limit: int = 100
    ) -> list[GetAudio]:
        """Получить все аудио для возрастной категории"""
        # Проверяем существование категории
        age_category = await ClassifierDAO.get_one(
            session=cls.session,
            model=AgeCategory,
            id=age_category_id
        )
        if not age_category:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Age category with id {age_category_id} not found"
            )
        
        audios = await cls.get_all(
            session=cls.session,
            *['animal', 'age_category'],
            age_category_id=age_category_id
        )
        
        audios = audios[skip:skip + limit]
        return [cls._to_get_schema(audio) for audio in audios]
    
    @classmethod
    async def get_audios_by_animal_and_age(
        cls,
        animal_id: int,
        age_category_id: int
    ) -> list[GetAudio]:
        """Получить аудио для животного по возрастной категории"""
        audios = await cls.get_all(
            session=cls.session,
            *['animal', 'age_category'],
            animal_id=animal_id,
            age_category_id=age_category_id
        )
        
        return [cls._to_get_schema(audio) for audio in audios]
    
    @classmethod
    async def create_audio(cls, audio_data: AddAudio) -> GetAudio:
        """Создать новое аудио"""
        # Проверяем существование животного
        animal = await AnimalDAO.get_one_by_id(audio_data.animal_id, session=cls.session)
        if not animal:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Animal with id {audio_data.animal_id} not found"
            )
        
        # Проверяем существование возрастной категории
        age_category = await ClassifierDAO.get_one(
            session=cls.session,
            model=AgeCategory,
            id=audio_data.age_category_id
        )
        if not age_category:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Age category with id {audio_data.age_category_id} not found"
            )
        
        # Создаем аудио
        audio = await cls.add(
            session=cls.session,
            **audio_data.model_dump(exclude_none=True)
        )
        
        # Получаем созданное аудио со связями
        audio_with_relations = await cls.get_one_by_id(
            audio.id,
            session=cls.session,
            *['animal', 'age_category']
        )
        
        return cls._to_get_schema(audio_with_relations)
    
    @classmethod
    async def update_audio(
        cls, 
        audio_id: int, 
        audio_data: UpdateAudio
    ) -> GetAudio:
        """Обновить аудио"""
        # Проверяем существование аудио
        existing_audio = await cls.get_one_by_id(audio_id, session=cls.session)
        if not existing_audio:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Audio with id {audio_id} not found"
            )
        
        # Если меняется возрастная категория, проверяем её существование
        if audio_data.age_category_id is not None:
            age_category = await ClassifierDAO.get_one(
                session=cls.session,
                model=AgeCategory,
                id=audio_data.age_category_id
            )
            if not age_category:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Age category with id {audio_data.age_category_id} not found"
                )
        
        # Обновляем
        update_data = audio_data.model_dump(exclude_none=True)
        if update_data:
            audio = await cls.update(
                audio_id,
                session=cls.session,
                **update_data
            )
        
        # Получаем обновленное аудио со связями
        audio_with_relations = await cls.get_one_by_id(
            audio_id,
            session=cls.session,
            *['animal', 'age_category']
        )
        
        return cls._to_get_schema(audio_with_relations)
    
    @classmethod
    async def delete_audio(cls, audio_id: int) -> bool:
        """Удалить аудио"""
        # Проверяем существование
        audio = await cls.get_one_by_id(audio_id, session=cls.session)
        if not audio:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Audio with id {audio_id} not found"
            )
        
        # Удаляем файл, если он существует
        if audio.audio_filepath:
            file_path = os.path.join(settings.AUDIO_FILES_PATH, audio.audio_filepath)
            if os.path.exists(file_path):
                os.remove(file_path)
        
        # Удаляем запись из БД
        rows_deleted = await cls.delete(audio_id, session=cls.session)
        return rows_deleted > 0
    
    @classmethod
    async def upload_audio_file(
        cls,
        audio_id: int,
        file: UploadFile
    ) -> str:
        """Загрузить аудиофайл"""
        # Проверяем существование аудио
        audio = await cls.get_one_by_id(audio_id, session=cls.session)
        if not audio:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Audio with id {audio_id} not found"
            )
        
        # Проверяем тип файла
        if not file.content_type.startswith('audio/'):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File must be an audio file"
            )
        
        # Создаем директорию если не существует
        os.makedirs(settings.AUDIO_FILES_PATH, exist_ok=True)
        
        # Генерируем уникальное имя файла
        file_extension = os.path.splitext(file.filename)[1]
        unique_filename = f"{uuid.uuid4()}{file_extension}"
        file_path = os.path.join(settings.AUDIO_FILES_PATH, unique_filename)
        
        # Сохраняем файл
        try:
            content = await file.read()
            with open(file_path, "wb") as f:
                f.write(content)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to save file: {str(e)}"
            )
        
        # Обновляем запись в БД
        await cls.update(
            audio_id,
            session=cls.session,
            audio_filepath=unique_filename
        )
        
        return unique_filename
    
    @classmethod
    async def get_audio_file_path(cls, audio_id: int) -> str:
        """Получить путь к аудиофайлу"""
        audio = await cls.get_one_by_id(audio_id, session=cls.session)
        if not audio:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Audio with id {audio_id} not found"
            )
        
        if not audio.audio_filepath:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Audio file not found"
            )
        
        file_path = os.path.join(settings.AUDIO_FILES_PATH, audio.audio_filepath)
        if not os.path.exists(file_path):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Audio file not found on disk"
            )
        
        return file_path
    
    @classmethod
    def _to_get_schema(cls, audio) -> GetAudio:
        """Конвертирует модель в схему GetAudio"""
        return GetAudio(
            id=audio.id,
            animal_id=audio.animal_id,
            name=audio.name,
            age_category=audio.age_category,
            description=audio.description,
            description_short=audio.description_short,
            audio_filepath=audio.audio_filepath,
            duration=audio.duration,
            order=audio.order,
            audio_url=audio.audio_url if hasattr(audio, 'audio_url') else None,
            file_info=audio.file_info if hasattr(audio, 'file_info') else None,
            created_at=audio.created_at if hasattr(audio, 'created_at') else None
        )