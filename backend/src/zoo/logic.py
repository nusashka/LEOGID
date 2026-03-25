from sqlalchemy import select, exists
from fastapi import HTTPException, status, UploadFile
import shutil
import uuid
from src.database import with_session
from src.zoo.dao import ZooDAO
from src.zoo.schemas import AddZoo, UpdateZoo
from src.classifiers.models import City, Street, House
from src.config import settings


class ZooLogic(ZooDAO):
    @classmethod
    async def _save_icon_file(cls, icon: UploadFile, zoo_id: int = None) -> str:
        """
        Сохраняет иконку на диск и возвращает имя файла
        """
        if not icon.content_type.startswith("image/"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Файл должен быть изображением"
            )
        
        ext = icon.filename.split(".")[-1] if "." in icon.filename else "png"
        if zoo_id:
            icon_filepath = f"zoo_{zoo_id}_{uuid.uuid4().hex}.{ext}"
        else:
            icon_filepath = f"temp_{uuid.uuid4().hex}.{ext}"
        
        file_path = settings.ZOO_ICONS_PATH / icon_filepath
        try:
            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(icon.file, buffer)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Ошибка при сохранении файла: {str(e)}"
            )
        finally:
            await icon.close()
        
        return icon_filepath
    
    @classmethod
    async def _delete_icon_file(cls, icon_filepath: str | None):
        """Удаляет файл иконки с диска"""
        if not icon_filepath:
            return
        
        file_path = settings.ZOO_ICONS_PATH / icon_filepath
        if file_path.exists():
            try:
                file_path.unlink()
            except Exception:
                pass
    
    @classmethod
    @with_session
    async def add_zoo(cls, session, zoo_data: AddZoo, icon: UploadFile = None, gallery_photos: list[UploadFile] = None):
        # Проверка существования классификаторов
        for field, model in [('city_id', City), ('street_id', Street), ('house_id', House)]:
            exists_check = await session.scalar(
                select(exists().where(model.id == getattr(zoo_data, field)))
            )
            if not exists_check:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"{field} с id={getattr(zoo_data, field)} не существует"
                )
        
        # Конвертируем Pydantic модель в dict
        zoo_dict = zoo_data.model_dump()
        
        # Сохраняем иконку если есть
        icon_filepath = None
        if icon:
            icon_filepath = await cls._save_icon_file(icon)
            zoo_dict['icon_filepath'] = icon_filepath
        gallery = []
        if gallery_photos:
            for photo in gallery_photos:
                path = await cls._save_icon_file(photo)
                gallery.append(path)
            zoo_dict['gallery'] = gallery
            
        try:
            # Создаем объект модели
            new_zoo = cls.model(**zoo_dict)
            
            # Добавляем в сессию
            session.add(new_zoo)
            
            # Флашим чтобы получить ID
            await session.flush()
            
            # Если иконка была сохранена с временным именем, переименовываем
            if icon_filepath and icon_filepath.startswith("temp_"):
                old_path = settings.ZOO_ICONS_PATH / icon_filepath
                new_filepath = f"zoo_{new_zoo.id}_{icon_filepath[5:]}"
                new_path = settings.ZOO_ICONS_PATH / new_filepath
                
                if old_path.exists():
                    old_path.rename(new_path)
                    new_zoo.icon_filepath = new_filepath
                    session.add(new_zoo)
                    await session.flush()
            
            # Коммитим
            await session.commit()
            
            # Вместо refresh, делаем отдельный запрос с загрузкой связей
            from sqlalchemy.orm import selectinload
            
            stmt = select(cls.model).where(cls.model.id == new_zoo.id).options(
                selectinload(cls.model.city),
                selectinload(cls.model.street),
                selectinload(cls.model.house)
            )
            result = await session.execute(stmt)
            new_zoo = result.scalar_one()
            
            return new_zoo
            
        except Exception as e:
            await session.rollback()
            if icon_filepath:
                await cls._delete_icon_file(icon_filepath)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Ошибка при создании зоопарка: {str(e)}"
            )
    
    @classmethod
    @with_session
    async def update_zoo(
            cls, session, 
            id: int, 
            update_data: UpdateZoo, 
            icon: UploadFile = None,
            gallery_photos: list[UploadFile] = None
        ):
        # Проверяем существование зоопарка
        stmt = select(exists().where(cls.model.id == id))
        zoo_exists = await session.scalar(stmt)

        if not zoo_exists:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Зоопарк не найден"
            )
        
        # Получаем текущие данные
        current_zoo = await cls.get_zoo_by_id(id=id)
        
        # Конвертируем в dict
        values = update_data.model_dump(exclude_unset=True)
        # Обработка новой иконки
        if icon:
            new_icon_filepath = await cls._save_icon_file(icon, zoo_id=id)
            values['icon_filepath'] = new_icon_filepath
            
            # Удаляем старую иконку
            if current_zoo and current_zoo.icon_filepath:
                await cls._delete_icon_file(current_zoo.icon_filepath)
        
        # 1. Очистить (пустой список)
        if len(gallery_photos) == 0:
            if current_zoo.gallery:
                for path in current_zoo.gallery:
                    await cls._delete_icon_file(path)
            values['gallery'] = []
        
        else:
            if current_zoo.gallery:
                for path in current_zoo.gallery:
                    await cls._delete_icon_file(path)
            
            # Сохраняем новую
            new_gallery = [await cls._save_icon_file(p, zoo_id=id) for p in gallery_photos]
            values['gallery'] = new_gallery
        
        # Обновляем
        if values:
            await cls.update(id=id, **values)
            return await cls.get_zoo_by_id(id=id)
        
        return current_zoo

    @classmethod
    async def get_zoo_by_id(cls, id: int):
        zoo = await cls.get_one_by_id(id, "city", "street", "house")
        if not zoo:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Зоопарк не найден"
            )
        return zoo
    
    @classmethod
    async def get_all_zoos(cls, **filter_by):
        classifiers = ["city", "street", "house"]
        return await cls.get_all(*classifiers, **filter_by)
    
    @classmethod
    async def upload_icon(cls, id: int, icon: UploadFile):
        """Загрузка иконки для существующего зоопарка"""
        zoo = await cls.get_zoo_by_id(id=id)
        if not zoo:
            raise HTTPException(status_code=404, detail="Зоопарк не найден")
        
        if not icon.content_type.startswith("image/"):
            raise HTTPException(400, "Файл должен быть изображением")
        
        ext = icon.filename.split(".")[-1] if "." in icon.filename else "png"
        icon_filepath = f"zoo_{id}_{uuid.uuid4().hex}.{ext}"
        
        file_path = settings.ZOO_ICONS_PATH / icon_filepath
        try:
            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(icon.file, buffer)
        except Exception as e:
            raise HTTPException(500, f"Ошибка при сохранении файла: {str(e)}")
        finally:
            await icon.close()
        
        # Удаляем старую иконку
        if zoo.icon_filepath:
            await cls._delete_icon_file(zoo.icon_filepath)
        
        # Обновляем запись в БД
        await cls.update(id=id, icon_filepath=icon_filepath)
        
        return f"/uploads/icons/{icon_filepath}"
    
    @classmethod
    async def delete_icon(cls, id: int):
        zoo = await cls.get_zoo_by_id(id=id)
        if not zoo:
            raise HTTPException(404, "Зоопарк не найден")
        
        if not zoo.icon_filepath:
            raise HTTPException(400, "У зоопарка нет иконки")
        
        # Удаляем файл
        await cls._delete_icon_file(zoo.icon_filepath)
        
        # Обновляем запись в БД
        await cls.update(id=id, icon_filepath=None)
        
        return True
    
    @classmethod
    async def upload_gallery(cls, id: int, photos: list[UploadFile]):
        zoo = await cls.get_zoo_by_id(id=id)
        
        new_paths = []
        for photo in photos:
            path = await cls._save_icon_file(photo, zoo_id=id)
            new_paths.append(path)
        
        # Добавляем в галерею
        current_gallery = zoo.gallery or []
        current_gallery.extend(new_paths)
        await cls.update(id=id, gallery=current_gallery[:20])
        
        return {"added": len(new_paths), "total": len(current_gallery)}
    
    @classmethod
    async def delete_gallery_photo(cls, id: int, photo_idx: int):
        zoo = await cls.get_zoo_by_id(id=id)
        
        if not zoo.gallery or photo_idx >= len(zoo.gallery):
            raise HTTPException(404, "Фото не найдено")
        
        photo_path = zoo.gallery.pop(photo_idx)
        await cls._delete_icon_file(photo_path)
        await cls.update(id=id, gallery=zoo.gallery)
        
        return {"message": "Фото удалено"}
    
    @classmethod
    async def get_gallery(cls, id: int):
        zoo = await cls.get_zoo_by_id(id=id)
        return {
            "gallery": zoo.gallery or [],
            "gallery_urls": zoo.gallery_urls
        }