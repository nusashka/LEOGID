import os
import uuid
from pathlib import PurePosixPath
from typing import Optional
from fastapi import UploadFile, HTTPException, status

from src.audio.dao import AudioDAO
from src.audio.schemas import AddAudio, UpdateAudio, GetAudio
from src.animal.dao import AnimalDAO
from src.config import settings


class AudioLogic(AudioDAO):
    @staticmethod
    def _stored_audio_path(filename: str) -> str:
        """Публичный относительный путь, который сохраняется в БД."""
        return f"uploads/{settings.AUDIO_FILES_DIR}/{filename}"

    @staticmethod
    def _audio_filename(filepath: str) -> str:
        """Извлечь имя файла из нового или legacy-формата пути."""
        normalized = filepath.strip().replace("\\", "/").split("?", 1)[0].split("#", 1)[0]
        filename = PurePosixPath(normalized).name
        if not filename or filename in {".", ".."}:
            raise ValueError("Invalid audio filepath")
        return filename

    @classmethod
    def _audio_disk_path(cls, filepath: str):
        return settings.AUDIO_FILES_PATH / cls._audio_filename(filepath)

    @classmethod
    async def get_audio(cls, audio_id: int) -> None | GetAudio:
        """Получить аудио по ID"""
        audio = await cls.get_one_with_relations(id=audio_id)
        if not audio:
            return None
        
        return audio
    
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
        
        return await cls.get_one_with_relations(id=audio.id)
    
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
            await cls.update(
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
        
        return await cls.get_one_with_relations(id=audio_id)
    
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
    async def delete_audio(cls, audio_id: int):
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
        
        await cls.delete(id=audio_id)
        
        return {"message": "Audio deleted successfully"}

    @classmethod
    async def delete_audios(cls, ids: list[int]):
        audioes = await cls.get_many_by_ids(ids)
        for audio in audioes:
            if audio.audio_filepath:
                await cls._delete_audio_file(audio.audio_filepath)

        deleted_count = await cls.delete_many(ids=ids)
        return {"message": f"Удалено аудио: {deleted_count}", "deleted_count": deleted_count}

    @classmethod
    async def delete_all_audios(cls):
        audioes = await cls.get_all()
        for audio in audioes:
            if audio.audio_filepath:
                await cls._delete_audio_file(audio.audio_filepath)

        deleted_count = await cls.delete_all()
        return {"message": f"Удалено аудио: {deleted_count}", "deleted_count": deleted_count}
    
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
        
        file_path = cls._audio_disk_path(audio.audio_filepath)
        if not file_path.exists():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Audio file not found on disk"
            )
        
        return str(file_path)
    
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
        
        return AudioLogic._stored_audio_path(unique_filename)
    
    @staticmethod
    async def _delete_audio_file(filepath: str):
        """Удалить аудиофайл"""
        full_path = AudioLogic._audio_disk_path(filepath)
        if full_path.exists():
            full_path.unlink()
            
    @classmethod
    async def get_suitable_audio(cls, age_category_id: int, animal_id: int):
        if not age_category_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Возрастная категория не определена"
            )

        audio = await cls.get_one_filtered_with_relations(
            animal_id=animal_id,
            age_category_id=age_category_id
        )
            
        if not audio:
            audioes = await cls.get_all_with_relations(animal_id=animal_id)
            if not audioes:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="audio not found"
                )
            
            audio = max(
                audioes,
                key=lambda d: int(d.age_category.code)
            )            

        return audio
