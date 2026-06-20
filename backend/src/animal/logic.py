from fastapi import HTTPException, status, UploadFile
import shutil
import uuid
from src.animal.dao import AnimalDAO
from src.animal.schemas import AddAnimal, UpdateAnimal
from src.config import settings
from src.media_paths import media_disk_path, media_filename, stored_upload_path


class AnimalLogic(AnimalDAO):
    MEDIA_DIR = settings.ANIMAL_ICONS_DIR

    @classmethod
    def _icon_disk_path(cls, filepath: str):
        return media_disk_path(settings.ANIMAL_ICONS_PATH, cls.MEDIA_DIR, filepath)

    @classmethod
    async def _save_icon_file(cls, icon: UploadFile, animal_id: int = None) -> str:
        if not icon.content_type.startswith("image/"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Файл должен быть изображением"
            )
        
        ext = icon.filename.split(".")[-1] if "." in icon.filename else "png"
        if animal_id:
            icon_filepath = f"animal_{animal_id}_{uuid.uuid4().hex}.{ext}"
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
    async def add_animal(cls, animal_data: AddAnimal, icon: UploadFile = None):
        # Конвертируем Pydantic модель в dict
        animal_dict = animal_data.model_dump()
        
        # Сохраняем иконку если есть
        icon_filepath = None
        if icon:
            icon_filepath = await cls._save_icon_file(icon)
            animal_dict['icon_filepath'] = icon_filepath
        
        try:
            # Используем базовый метод add
            new_animal = await cls.add(**animal_dict)
            
            # Если иконка была сохранена с временным именем, переименовываем
            icon_filename = media_filename(icon_filepath, cls.MEDIA_DIR) if icon_filepath else None
            if icon_filename and icon_filename.startswith("temp_"):
                old_path = cls._icon_disk_path(icon_filepath)
                new_filename = f"animal_{new_animal.id}_{icon_filename[5:]}"
                new_filepath = stored_upload_path(cls.MEDIA_DIR, new_filename)
                new_path = cls._icon_disk_path(new_filepath)
                
                if old_path.exists():
                    old_path.rename(new_path)
                    # Обновляем путь в БД
                    await cls.update(id=new_animal.id, icon_filepath=new_filepath)
                    new_animal.icon_filepath = new_filepath
            
            # Получаем полные данные с отношениями
            return await cls.get_one_with_zoo(new_animal.id)
            
        except Exception as e:
            if icon_filepath:
                await cls._delete_icon_file(icon_filepath)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Ошибка при создании животного: {str(e)}"
            )
            
    @classmethod
    async def add_animal_to_fav(user_id: int, animal_id: int):
        ...
    
    @classmethod
    async def get_animal_by_id(cls, id: int):
        animal = await cls.get_one_with_zoo(id=id)
        
        if not animal:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Животное не найден"
            )
        return animal
    
    @classmethod
    async def get_all_animals(cls, **filter_by):
        return await cls.get_all_with_zoo(**filter_by)
    
    @classmethod
    async def update_animal(cls, id: int, update_data: UpdateAnimal, icon: UploadFile = None):
        # Проверяем существование животного
        animal = await cls.get_one_with_zoo(id=id)
        if not animal:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Животное не найден"
            )
        
        # Конвертируем в dict, исключая неустановленные поля
        values = update_data.model_dump(exclude_unset=True)
        
        # Обработка новой иконки
        if icon:
            new_icon_filepath = await cls._save_icon_file(icon, animal_id=id)
            values['icon_filepath'] = new_icon_filepath
            
            # Удаляем старую иконку
            if animal.icon_filepath:
                await cls._delete_icon_file(animal.icon_filepath)
        
        # Обновляем данные
        if values:
            updated_animal = await cls.update(id=id, **values)
            return await cls.get_one_with_zoo(updated_animal.id)
        
        # Если ничего не обновляли, возвращаем исходные данные с отношениями
        return await cls.get_one_with_zoo(id=id)
    
    @classmethod
    async def upload_icon(cls, id: int, icon: UploadFile):
        animal = await cls.get_one_with_zoo(id=id)
        if not animal:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Животное не найден"
            )
        
        if not icon.content_type.startswith("image/"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Файл должен быть изображением"
            )
        
        # Сохраняем новую иконку
        ext = icon.filename.split(".")[-1] if "." in icon.filename else "png"
        icon_filepath = f"animal_{id}_{uuid.uuid4().hex}.{ext}"
        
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
        
        # Удаляем старую иконку
        if animal.icon_filepath:
            await cls._delete_icon_file(animal.icon_filepath)
        
        # Обновляем запись в БД
        stored_filepath = stored_upload_path(cls.MEDIA_DIR, icon_filepath)
        await cls.update(id=id, icon_filepath=stored_filepath)
        
        return stored_filepath
    
    @classmethod
    async def delete_icon(cls, id: int):
        """
        Удаление иконки животного
        """
        animal = await cls.get_one_with_zoo(id=id)
        if not animal:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Животное не найден"
            )
        
        if not animal.icon_filepath:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="У животного нет иконки"
            )
        
        # Удаляем файл
        await cls._delete_icon_file(animal.icon_filepath)
        
        # Обновляем запись в БД
        await cls.update(id=id, icon_filepath=None)
        
        return {"message": "Иконка успешно удалена"}
    
    @classmethod
    async def delete_animal(cls, id: int):
        animal = await cls.get_one_with_zoo(id=id)
        if not animal:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Животное не найден"
            )
        
        # Удаляем иконку если есть
        if animal.icon_filepath:
            await cls._delete_icon_file(animal.icon_filepath)
        
        # Удаляем запись из БД
        deleted_count = await cls.delete(id=id)
        
        if not deleted_count:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Животное не найден"
            )
        
        return {"message": "Животное успешно удалено"}

    @classmethod
    async def delete_animals(cls, ids: list[int]):
        animals = await cls.get_many_by_ids(ids)
        for animal in animals:
            if animal.icon_filepath:
                await cls._delete_icon_file(animal.icon_filepath)

        deleted_count = await cls.delete_many(ids=ids)
        return {"message": f"Удалено животных: {deleted_count}", "deleted_count": deleted_count}

    @classmethod
    async def delete_all_animals(cls):
        animals = await cls.get_all()
        for animal in animals:
            if animal.icon_filepath:
                await cls._delete_icon_file(animal.icon_filepath)

        deleted_count = await cls.delete_all()
        return {"message": f"Удалено животных: {deleted_count}", "deleted_count": deleted_count}
    
    @classmethod
    async def search_animals(cls, query: str, limit: int = 20):
        if len(query.strip()) < 2:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Запрос должен содержать минимум 2 символа"
            )
        
        animals = await cls.search(query, limit)
        
        full_animals = []
        for animal in animals:
            full_animal = await cls.get_one_with_zoo(animal.id)
            if full_animal:
                full_animals.append(full_animal)
        
        return full_animals
