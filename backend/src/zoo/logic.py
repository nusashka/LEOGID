from sqlalchemy import select, exists
from fastapi import HTTPException, status, UploadFile
from src.database import with_session
from src.zoo.dao import ZooDAO
from pathlib import Path
import shutil
import uuid


UPLOAD_DIR = Path("uploads/icons")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

class ZooLogic(ZooDAO):
    @classmethod
    @with_session
    async def update_zoo(cls, session, id: int, **values):
        if not values:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Нет полей для обновления"
            )

        stmt = select(exists().where(cls.model.id == id))
        zoo_exists = await session.scalar(stmt)

        if not zoo_exists:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Месторождение не найдено"
            )

        return await cls.update(id=id, **values)

    @classmethod
    async def get_zoo_by_id(cls, id: int):
        zoo = await cls.get_one_by_id(id, "city", "street", "house")
        if not zoo:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Месторождение не найдено"
            )
        return zoo
    
    @classmethod
    async def get_all_zoos(cls, **filter_by):
        classifiers = ["city", "street", "house"]
        return await cls.get_all(*classifiers, **filter_by)
    
    @classmethod
    async def upload_icon(cls, id: int, icon: UploadFile):
        """Загрузка иконки для зоопарка"""
        # Проверка существования зоопарка
        zoo = await cls.get_one_by_id(id)
        if not zoo:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Зоопарк не найден"
            )
        
        # Проверка типа файла
        if not icon.content_type.startswith("image/"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Файл должен быть изображением"
            )
        
        # Генерация уникального имени
        ext = icon.filename.split(".")[-1] if "." in icon.filename else "png"
        icon_filename = f"zoo_{id}_{uuid.uuid4().hex}.{ext}"
        
        # Сохранение файла
        file_path = UPLOAD_DIR / icon_filename
        try:
            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(icon.file, buffer)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Ошибка при сохранении файла: {str(e)}"
            )
        
        # Если была старая иконка - удаляем
        if zoo.icon_filename:
            old_file = UPLOAD_DIR / zoo.icon_filename
            if old_file.exists():
                try:
                    old_file.unlink()
                except Exception:
                    pass  # Не критично, если не удалится
        
        # Обновляем запись в БД
        await cls.update(id=id, icon_filename=icon_filename)
        
        return f"/uploads/icons/{icon_filename}"
    
    @classmethod
    async def delete_icon(cls, id: int):
        """Удаление иконки зоопарка"""
        zoo = await cls.get_one_by_id(id)
        if not zoo:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Зоопарк не найден"
            )
        
        if not zoo.icon_filename:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="У зоопарка нет иконки"
            )
        
        # Удаляем файл
        file_path = UPLOAD_DIR / zoo.icon_filename
        if file_path.exists():
            try:
                file_path.unlink()
            except Exception as e:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail=f"Ошибка при удалении файла: {str(e)}"
                )
        
        # Обновляем запись в БД
        await cls.update(id=id, icon_filename=None)
        
        return True