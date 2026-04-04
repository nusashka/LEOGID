import os
import uuid
from typing import Optional, List
from fastapi import UploadFile, HTTPException, status

from src.audio.dao import AudioDAO
from src.audio.schemas import AddAudio, UpdateAudio, GetAudio
from src.animal.dao import AnimalDAO
from src.config import settings


class AudioLogic(AudioDAO):
    @classmethod
    async def get_audio(cls, audio_id: int) -> None | GetAudio:
        """Получить аудио по ID"""
        audio = await cls.get_one_by_id(id=audio_id)
        if not audio:
            return None
        
        return cls._to_get_schema(audio)
    
    @classmethod
    async def get_all_audios(
        cls,
        animal_id: Optional[int] = None,
        age_category_id: Optional[int] = None,
        skip: int = 0,
        limit: int = 100
    ) -> List[GetAudio]:
        """Получить все аудио с фильтрацией"""
        filters = {}
        if animal_id is not None:
            filters['animal_id'] = animal_id
        if age_category_id is not None:
            filters['age_category_id'] = age_category_id
        
        audios = await cls.get_all(**filters)
        
        audios = audios[skip:skip + limit]
        
        return [cls._to_get_schema(audio) for audio in audios]
    
    @classmethod
    async def get_audios_by_animal(
        cls, 
        animal_id: int,
        skip: int = 0,
        limit: int = 100
    ) -> List[GetAudio]:
        """Получить все аудио для животного"""
        animal = await AnimalDAO.get_one_by_id(id=animal_id)
        if not animal:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Animal with id {animal_id} not found"
            )
        
        audios = await cls.get_all(animal_id=animal_id)
        
        audios = audios[skip:skip + limit]
        
        return [cls._to_get_schema(audio) for audio in audios]
    
    @classmethod
    async def get_audios_by_age_category(
        cls,
        age_category_id: int,
        skip: int = 0,
        limit: int = 100
    ) -> List[GetAudio]:
        """Получить все аудио для возрастной категории"""
        audios = await cls.get_all(age_category_id=age_category_id)
        
        audios = audios[skip:skip + limit]
        return [cls._to_get_schema(audio) for audio in audios]
    
    @classmethod
    async def get_audios_by_animal_and_age(
        cls,
        animal_id: int,
        age_category_id: int
    ) -> List[GetAudio]:
        """Получить аудио для животного по возрастной категории"""
        audios = await cls.get_all(
            animal_id=animal_id,
            age_category_id=age_category_id
        )
        
        return [cls._to_get_schema(audio) for audio in audios]
    
    @classmethod
    async def create_audio(cls, audio_data: AddAudio, audio_file: Optional[UploadFile] = None) -> GetAudio:
        """Создать новое аудио"""
        animal = await AnimalDAO.get_one_by_id(id=audio_data.animal_id)
        if not animal:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Animal with id {audio_data.animal_id} not found"
            )
        
        audio = await cls.add(
            **audio_data.model_dump(exclude_none=True)
        )
        
        if audio_file:
            filepath = await cls._save_audio_file(audio.id, audio_file)
            audio = await cls.update(
                id=audio.id,
                audio_filepath=filepath
            )
        
        return cls._to_get_schema(audio)
    
    @classmethod
    async def update_audio(
        cls, 
        audio_id: int, 
        audio_data: UpdateAudio,
        audio_file: Optional[UploadFile] = None
    ) -> GetAudio:
        """Обновить аудио"""
        existing_audio = await cls.get_one_by_id(id=audio_id)
        if not existing_audio:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Audio with id {audio_id} not found"
            )
        
        update_data = audio_data.model_dump(exclude_none=True)
        if update_data:
            audio = await cls.update(
                id=audio_id,
                **update_data
            )
        
        if audio_file:
            if existing_audio.audio_filepath:
                await cls._delete_audio_file(existing_audio.audio_filepath)
            
            filepath = await cls._save_audio_file(audio_id, audio_file)
            await cls.update(
                id=audio_id,
                audio_filepath=filepath
            )
        
        return cls._to_get_schema(existing_audio)
    
    @classmethod
    async def delete_audio(cls, audio_id: int):
        """Удалить аудио"""
        audio = await cls.get_one_by_id(id=audio_id)
        if not audio:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Audio with id {audio_id} not found"
            )
        
        if audio.audio_filepath:
            await cls._delete_audio_file(audio.audio_filepath)
        
        await cls.delete(id=audio_id)
        
        return {"message": "Audio deleted successfully"}
    
    @classmethod
    async def upload_audio_file(
        cls,
        audio_id: int,
        file: UploadFile
    ) -> str:
        """Загрузить аудиофайл"""
        audio = await cls.get_one_by_id(id=audio_id)
        if not audio:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Audio with id {audio_id} not found"
            )
        
        if not file.content_type.startswith('audio/'):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File must be an audio file"
            )
        
        if audio.audio_filepath:
            await cls._delete_audio_file(audio.audio_filepath)
        
        filepath = await cls._save_audio_file(audio_id, file)
        
        await cls.update(
            id=audio_id,
            audio_filepath=filepath
        )
        
        return filepath
    
    @classmethod
    async def delete_audio_file(cls, audio_id: int):
        """Удалить аудиофайл"""
        audio = await cls.get_one_by_id(id=audio_id)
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
        
        await cls._delete_audio_file(audio.audio_filepath)
        
        await cls.update(
            id=audio_id,
            audio_filepath=None
        )
        
        return {"message": "Audio file deleted successfully"}
    
    @classmethod
    async def get_audio_file_path(cls, audio_id: int) -> str:
        """Получить путь к аудиофайлу"""
        audio = await cls.get_one_by_id(id=audio_id)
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
        
        # audio_filepath - это только имя файла, добавляем полный путь
        file_path = os.path.join(settings.AUDIO_FILES_PATH, audio.audio_filepath)
        if not os.path.exists(file_path):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Audio file not found on disk"
            )
        
        return file_path
    
    @staticmethod
    async def _save_audio_file(audio_id: int, file: UploadFile) -> str:
        """Сохранить аудиофайл на диск"""
        os.makedirs(settings.AUDIO_FILES_PATH, exist_ok=True)
        
        file_extension = os.path.splitext(file.filename)[1]
        unique_filename = f"audio_{audio_id}_{uuid.uuid4()}{file_extension}"
        file_path = os.path.join(settings.AUDIO_FILES_PATH, unique_filename)
        
        try:
            content = await file.read()
            with open(file_path, "wb") as f:
                f.write(content)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to save file: {str(e)}"
            )
        
        return unique_filename
    
    @staticmethod
    async def _delete_audio_file(filepath: str):
        """Удалить аудиофайл"""
        full_path = os.path.join(settings.AUDIO_FILES_PATH, filepath)
        if os.path.exists(full_path):
            os.remove(full_path)
    
    @classmethod
    def _to_get_schema(cls, audio) -> GetAudio:
        """Конвертирует модель в схему GetAudio"""
        return GetAudio(
            id=audio.id,
            animal_id=audio.animal_id,
            name=audio.name,
            age_category_id=audio.age_category_id,
            description=audio.description,
            description_short=audio.description_short,
            audio_filepath=audio.audio_filepath,
            duration=audio.duration,
            order=audio.order,
            audio_url=audio.audio_url if hasattr(audio, 'audio_url') else None,
            file_info=audio.file_info if hasattr(audio, 'file_info') else None,
            created_at=audio.created_at if hasattr(audio, 'created_at') else None
        )