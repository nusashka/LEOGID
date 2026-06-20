# src/photos/logic.py
from sqlalchemy import select, delete
from fastapi import HTTPException, status, UploadFile
import shutil
import uuid
from src.database import with_session
from src.config import settings
from src.media_paths import media_disk_path, stored_upload_path
from src.photo.dao import PhotoDAO


class PhotoLogic(PhotoDAO):
    @classmethod
    async def _save_file(cls, file: UploadFile, content_type: str, object_id: int) -> str:
        if not file:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Файл не предоставлен"
            )
        
        if not file.content_type:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Не удалось определить тип файла"
            )
        
        allowed_types = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/jpg"]
        if file.content_type not in allowed_types:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Неподдерживаемый формат изображения. Разрешены: {', '.join(allowed_types)}"
            )
        
        if not content_type or not content_type.strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="content_type не может быть пустым"
            )
        
        if not object_id or object_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="object_id должен быть положительным числом"
            )
        
        upload_dir = settings.PHOTOS_STORAGE_PATH / content_type
        upload_dir.mkdir(parents=True, exist_ok=True)
        
        ext = file.filename.split(".")[-1] if "." in file.filename else "jpg"
        filename = f"{content_type}_{object_id}_{uuid.uuid4().hex}.{ext}"
        file_path = upload_dir / filename
        
        try:
            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(file.file, buffer)
        except OSError as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Ошибка файловой системы: {str(e)}"
            )
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Ошибка при сохранении файла: {str(e)}"
            )
        finally:
            await file.close()
        
        return stored_upload_path(settings.PHOTOS_STORAGE_DIR, f"{content_type}/{filename}")
    
    @classmethod
    async def _delete_file(cls, file_path: str):
        if not file_path:
            return
        
        full_path = media_disk_path(
            settings.PHOTOS_STORAGE_PATH,
            settings.PHOTOS_STORAGE_DIR,
            file_path,
        )
        if full_path.exists():
            try:
                if full_path.is_file():
                    full_path.unlink()
                else:
                    shutil.rmtree(full_path)
            except PermissionError:
                pass
            except OSError:
                pass
    
    @classmethod
    @with_session
    async def add_photo(
        cls,
        session,
        file: UploadFile,
        content_type: str,
        object_id: int,
        description: str = None
    ):
        try:
            file_path = await cls._save_file(file, content_type, object_id)
            
            if description and len(description) > 500:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Описание не должно превышать 500 символов"
                )
            
            photo = cls.model(
                filename=file.filename,
                file_path=file_path,
                description=description,
                content_type=content_type,
                object_id=object_id
            )
            
            session.add(photo)
            await session.commit()
            await session.refresh(photo)
            
        except HTTPException:
            await session.rollback()
            raise
        except Exception as e:
            await session.rollback()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Ошибка при добавлении фото: {str(e)}"
            )
            
        return photo
    
    @classmethod
    @with_session
    async def delete_photo(cls, session, photo_id: int):
        if not photo_id or photo_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="ID фото должен быть положительным числом"
            )
        
        try:
            result = await session.execute(
                select(cls.model).where(cls.model.id == photo_id)
            )
            photo = result.scalar_one_or_none()
            
            if not photo:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Фото не найдено"
                )
            
            await cls._delete_file(photo.file_path)
            
            await session.execute(
                delete(cls.model).where(cls.model.id == photo_id)
            )
            await session.commit()
            
        except HTTPException:
            await session.rollback()
            raise
        except Exception as e:
            await session.rollback()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Ошибка при удалении фото: {str(e)}"
            )
            
        return {"message": "Фото удалено", "id": photo_id}

    @classmethod
    async def delete_photos(cls, ids: list[int]):
        photos = await cls.get_many_by_ids(ids)
        for photo in photos:
            await cls._delete_file(photo.file_path)

        deleted_count = await cls.delete_many(ids=ids)
        return {"message": f"Удалено фото: {deleted_count}", "deleted_count": deleted_count}

    @classmethod
    async def delete_all_photos(cls):
        photos = await cls.get_all()
        for photo in photos:
            await cls._delete_file(photo.file_path)

        deleted_count = await cls.delete_all()
        return {"message": f"Удалено фото: {deleted_count}", "deleted_count": deleted_count}
    
    @classmethod
    async def get_photos(
        cls,
        content_type: str,
        object_id: int
    ):
        if not content_type or not content_type.strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="content_type не может быть пустым"
            )
        
        if not object_id or object_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="object_id должен быть положительным числом"
            )
        
        return await cls.get_all(content_type=content_type, object_id=object_id)
        
    @classmethod
    async def get_one_photo_by_id(cls, id:int):
        photo = await cls.get_one_or_none_by_id(id=id)
        if not photo: 
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Фото с таким id не существует')
        
        return photo

    @classmethod
    async def update_photo(cls, photo_id: int, description: str | None = None):
        if not photo_id or photo_id <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="ID фото должен быть положительным числом"
            )

        photo = await cls.get_one_or_none_by_id(id=photo_id)
        if not photo:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Фото не найдено"
            )

        if description is not None and len(description) > 500:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Описание не должно превышать 500 символов"
            )

        if description is not None:
            return await cls.update(id=photo_id, description=description)

        return photo
