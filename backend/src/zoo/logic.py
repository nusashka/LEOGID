from sqlalchemy import select, exists
from fastapi import HTTPException, status, UploadFile
from math import radians, sin, cos, sqrt, atan2
import shutil
import uuid
from src.database import with_session
from src.zoo.dao import ZooDAO
from src.zoo.schemas import AddZoo, UpdateZoo
from src.classifiers.models import City, Street, House
from src.config import settings
from src.media_paths import media_disk_path, media_filename, stored_upload_path
from src.user.logic import UserLogic
from src.user.auth import create_token, set_token


class ZooLogic(ZooDAO):
    MEDIA_DIR = settings.ZOO_ICONS_DIR
    GALLERY_MEDIA_DIR = settings.PHOTOS_STORAGE_DIR

    @classmethod
    def _icon_disk_path(cls, filepath: str):
        return media_disk_path(settings.ZOO_ICONS_PATH, cls.MEDIA_DIR, filepath)

    @classmethod
    def _gallery_disk_path(cls, filepath: str):
        return media_disk_path(
            settings.PHOTOS_STORAGE_PATH,
            cls.GALLERY_MEDIA_DIR,
            filepath,
        )

    @classmethod
    async def _save_icon_file(cls, icon: UploadFile, zoo_id: int = None) -> str:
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
        
        file_path = cls._icon_disk_path(icon_filepath)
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
        
        return stored_upload_path(cls.MEDIA_DIR, icon_filepath)

    @classmethod
    async def _save_gallery_file(cls, photo: UploadFile, zoo_id: int | None = None) -> str:
        if not photo.content_type or not photo.content_type.startswith("image/"):
            raise HTTPException(status_code=400, detail="Файл должен быть изображением")

        ext = photo.filename.split(".")[-1] if photo.filename and "." in photo.filename else "png"
        filename = f"zoo_gallery_{zoo_id or 'temp'}_{uuid.uuid4().hex}.{ext}"
        file_path = cls._gallery_disk_path(filename)
        try:
            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(photo.file, buffer)
        finally:
            await photo.close()
        return stored_upload_path(cls.GALLERY_MEDIA_DIR, filename)

    @classmethod
    async def _delete_gallery_file(cls, filepath: str | None):
        if not filepath:
            return
        file_path = (
            cls._icon_disk_path(filepath)
            if f"uploads/{cls.MEDIA_DIR}/" in filepath.replace("\\", "/")
            else cls._gallery_disk_path(filepath)
        )
        if file_path.exists():
            file_path.unlink()
    
    def calculate_distance(
        lat1: float,
        lon1: float,
        lat2: float,
        lon2: float,
    ) -> float:
        earth_radius = 6371

        d_lat = radians(lat2 - lat1)
        d_lon = radians(lon2 - lon1)

        lat1 = radians(lat1)
        lat2 = radians(lat2)

        a = (
            sin(d_lat / 2) ** 2
            + cos(lat1) * cos(lat2) * sin(d_lon / 2) ** 2
        )

        c = 2 * atan2(sqrt(a), sqrt(1 - a))

        return earth_radius * c
    
    @classmethod
    async def _delete_icon_file(cls, icon_filepath: str | None):
        if not icon_filepath:
            return
        
        file_path = cls._icon_disk_path(icon_filepath)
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
                path = await cls._save_gallery_file(photo)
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
            icon_filename = media_filename(icon_filepath, cls.MEDIA_DIR) if icon_filepath else None
            if icon_filename and icon_filename.startswith("temp_"):
                old_path = cls._icon_disk_path(icon_filepath)
                new_filename = f"zoo_{new_zoo.id}_{icon_filename[5:]}"
                new_filepath = stored_upload_path(cls.MEDIA_DIR, new_filename)
                new_path = cls._icon_disk_path(new_filepath)
                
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
        if not gallery_photos:
            if current_zoo.gallery:
                for path in current_zoo.gallery:
                    await cls._delete_gallery_file(path)
            values['gallery'] = []
        
        else:
            if current_zoo.gallery:
                for path in current_zoo.gallery:
                    await cls._delete_gallery_file(path)
            
            # Сохраняем новую
            new_gallery = [await cls._save_gallery_file(p, zoo_id=id) for p in gallery_photos]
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
        
        file_path = cls._icon_disk_path(icon_filepath)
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
        stored_filepath = stored_upload_path(cls.MEDIA_DIR, icon_filepath)
        await cls.update(id=id, icon_filepath=stored_filepath)
        
        return stored_filepath
    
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
    async def _delete_zoo_files(cls, zoo):
        if zoo.icon_filepath:
            await cls._delete_icon_file(zoo.icon_filepath)
        if zoo.gallery:
            for path in zoo.gallery:
                await cls._delete_gallery_file(path)

    @classmethod
    async def delete_zoo(cls, id: int):
        zoo = await cls.get_one_by_id(id=id)
        if not zoo:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Зоопарк не найден")

        await cls._delete_zoo_files(zoo)
        deleted_count = await cls.delete(id=id)
        if not deleted_count:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Зоопарк не найден")

        return {"message": f"Зоопарк с id={id} удален"}

    @classmethod
    async def delete_zoos(cls, ids: list[int]):
        zoos = await cls.get_many_by_ids(ids)
        for zoo in zoos:
            await cls._delete_zoo_files(zoo)

        deleted_count = await cls.delete_many(ids=ids)
        return {"message": f"Удалено зоопарков: {deleted_count}", "deleted_count": deleted_count}

    @classmethod
    async def delete_all_zoos(cls):
        zoos = await cls.get_all()
        for zoo in zoos:
            await cls._delete_zoo_files(zoo)

        deleted_count = await cls.delete_all()
        return {"message": f"Удалено зоопарков: {deleted_count}", "deleted_count": deleted_count}
    
    @classmethod
    async def get_nearest_zoo(
        cls,
        latitude: float,
        longitude: float,
    ):
        zoos = await cls.get_all_zoos()

        if not zoos:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Зоопарки не найдены"
            )

        nearest_zoo = None
        nearest_distance = None

        for zoo in zoos:
            distance = cls.calculate_distance(
                latitude,
                longitude,
                zoo.latitude,
                zoo.longitude,
            )

            if nearest_distance is None or distance < nearest_distance:
                nearest_distance = distance
                nearest_zoo = zoo

        return {
            "zoo": nearest_zoo,
            "distance_km": round(nearest_distance, 2),
        }
        
    @classmethod
    async def set_current_zoo(cls, zoo_id, user, response=None):
        await cls.get_zoo_by_id(id=zoo_id)

        if getattr(user, "is_guest", False):
            guest_token = create_token({
                "sub": str(user.id),
                "is_guest": True,
                "role": "guest",
                "age_category_id": user.age_category_id,
                "current_zoo_id": zoo_id,
            })
            if response is not None:
                set_token(token=guest_token, name="guest_token", response=response)

            return {
                "message": "ok",
                "current_zoo_id": zoo_id,
                "guest_token": guest_token,
            }

        updated_user = await UserLogic.update(id=user.id, current_zoo_id=zoo_id)
        return {
            "message": "ok",
            "current_zoo_id": updated_user.current_zoo_id,
            "user": updated_user,
        }
        
        
