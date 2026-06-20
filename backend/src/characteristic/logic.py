from fastapi import HTTPException, status
import shutil
import uuid

from src.animal.dao import AnimalDAO
from src.characteristic.dao import AnimalCharacteristicDAO, CharacteristicDAO
from src.characteristic.schemas import (
    AddCharacteristic,
    SetAnimalCharacteristicValue,
    UpdateCharacteristic,
)
from src.config import settings
from src.media_paths import media_disk_path, media_filename, stored_upload_path
from src.zoo.dao import ZooDAO
from fastapi import UploadFile


class CharacteristicLogic(CharacteristicDAO):
    MEDIA_DIR = settings.CHARACTERISTIC_ICONS_DIR

    @classmethod
    def _icon_disk_path(cls, filepath: str):
        return media_disk_path(settings.CHARACTERISTIC_ICONS_PATH, cls.MEDIA_DIR, filepath)

    @classmethod
    async def _save_icon_file(cls, icon: UploadFile, characteristic_id: int = None) -> str:
        if not icon.content_type or not icon.content_type.startswith("image/"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Файл должен быть изображением",
            )

        ext = icon.filename.split(".")[-1] if icon.filename and "." in icon.filename else "png"
        if characteristic_id:
            icon_filepath = f"characteristic_{characteristic_id}_{uuid.uuid4().hex}.{ext}"
        else:
            icon_filepath = f"temp_{uuid.uuid4().hex}.{ext}"

        file_path = cls._icon_disk_path(icon_filepath)
        try:
            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(icon.file, buffer)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Ошибка при сохранении файла: {str(e)}",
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
    async def get_characteristics(cls, **filters):
        zoo_id = filters.pop("zoo_id", None)
        include_global = filters.pop("include_global", True)

        if zoo_id is not None:
            return await cls.get_all_for_zoo(zoo_id=zoo_id, include_global=include_global)

        return await cls.get_all(**filters)

    @classmethod
    async def add_characteristic(cls, data: AddCharacteristic, icon: UploadFile = None):
        payload = data.model_dump()
        payload["name"] = payload["name"].strip()
        if not payload["name"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Название характеристики не может быть пустым",
            )

        if payload.get("zoo_id"):
            zoo = await ZooDAO.get_one_or_none_by_id(id=payload["zoo_id"])
            if not zoo:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Зоопарк с id={payload['zoo_id']} не найден",
                )

        duplicate = await cls.get_one_or_none(name=payload["name"], zoo_id=payload.get("zoo_id"))
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Такая характеристика уже существует для этого зоопарка",
            )

        icon_filepath = None
        if icon:
            icon_filepath = await cls._save_icon_file(icon)
            payload["icon_filepath"] = icon_filepath

        try:
            new_characteristic = await cls.add(**payload)

            icon_filename = media_filename(icon_filepath, cls.MEDIA_DIR) if icon_filepath else None
            if icon_filename and icon_filename.startswith("temp_"):
                old_path = cls._icon_disk_path(icon_filepath)
                new_filename = f"characteristic_{new_characteristic.id}_{icon_filename[5:]}"
                new_filepath = stored_upload_path(cls.MEDIA_DIR, new_filename)
                new_path = cls._icon_disk_path(new_filepath)

                if old_path.exists():
                    old_path.rename(new_path)
                    await cls.update(id=new_characteristic.id, icon_filepath=new_filepath)
                    new_characteristic.icon_filepath = new_filepath

            return await cls.get_one_by_id(new_characteristic.id)
        except Exception as e:
            if icon_filepath:
                await cls._delete_icon_file(icon_filepath)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Ошибка при создании характеристики: {str(e)}",
            )

    @classmethod
    async def update_characteristic(cls, id: int, data: UpdateCharacteristic, icon: UploadFile = None):
        current = await cls.get_one_or_none_by_id(id=id)
        if not current:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Тип характеристики не найден",
            )

        values = data.model_dump(exclude_unset=True)
        if "name" in values and values["name"] is not None:
            values["name"] = values["name"].strip()
            if not values["name"]:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Название характеристики не может быть пустым",
                )

        next_name = values.get("name", current.name)
        next_zoo_id = values.get("zoo_id", current.zoo_id)

        if "zoo_id" in values and values["zoo_id"] is not None:
            zoo = await ZooDAO.get_one_or_none_by_id(id=values["zoo_id"])
            if not zoo:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Зоопарк с id={values['zoo_id']} не найден",
                )

        duplicate = await cls.get_one_or_none(name=next_name, zoo_id=next_zoo_id)
        if duplicate and duplicate.id != id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Такая характеристика уже существует для этого зоопарка",
            )

        if icon:
            new_icon_filepath = await cls._save_icon_file(icon, characteristic_id=id)
            values["icon_filepath"] = new_icon_filepath
            if current.icon_filepath:
                await cls._delete_icon_file(current.icon_filepath)

        if not values:
            return await cls.get_one_by_id(id)

        updated = await cls.update(id=id, **values)
        return await cls.get_one_by_id(updated.id)

    @classmethod
    async def delete_characteristic(cls, id: int):
        characteristic = await cls.get_one_or_none_by_id(id=id)
        if characteristic and characteristic.icon_filepath:
            await cls._delete_icon_file(characteristic.icon_filepath)

        deleted = await cls.delete(id=id)
        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Тип характеристики не найден",
            )
        return {"message": "Тип характеристики удален"}

    @classmethod
    async def delete_characteristics(cls, ids: list[int]):
        characteristics = await cls.get_many_by_ids(ids)
        for characteristic in characteristics:
            if characteristic.icon_filepath:
                await cls._delete_icon_file(characteristic.icon_filepath)

        deleted_count = await cls.delete_many(ids=ids)
        return {"message": f"Удалено типов характеристик: {deleted_count}", "deleted_count": deleted_count}

    @classmethod
    async def delete_all_characteristics(cls):
        characteristics = await cls.get_all()
        for characteristic in characteristics:
            if characteristic.icon_filepath:
                await cls._delete_icon_file(characteristic.icon_filepath)

        deleted_count = await cls.delete_all()
        return {"message": f"Удалено типов характеристик: {deleted_count}", "deleted_count": deleted_count}

    @classmethod
    async def upload_icon(cls, id: int, icon: UploadFile):
        characteristic = await cls.get_one_or_none_by_id(id=id)
        if not characteristic:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Тип характеристики не найден",
            )

        new_icon_filepath = await cls._save_icon_file(icon, characteristic_id=id)
        if characteristic.icon_filepath:
            await cls._delete_icon_file(characteristic.icon_filepath)

        await cls.update(id=id, icon_filepath=new_icon_filepath)
        return new_icon_filepath

    @classmethod
    async def delete_icon(cls, id: int):
        characteristic = await cls.get_one_or_none_by_id(id=id)
        if not characteristic:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Тип характеристики не найден",
            )
        if not characteristic.icon_filepath:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="У характеристики нет иконки",
            )

        await cls._delete_icon_file(characteristic.icon_filepath)
        await cls.update(id=id, icon_filepath=None)
        return {"message": "Иконка характеристики удалена"}


class AnimalCharacteristicLogic(AnimalCharacteristicDAO):
    @classmethod
    async def _get_value_with_characteristic(cls, row_id: int):
        return await cls.get_one("characteristic", "age_category", id=row_id)

    @classmethod
    async def _get_animal_or_404(cls, animal_id: int):
        animal = await AnimalDAO.get_one_or_none_by_id(id=animal_id)
        if not animal:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Животное не найдено",
            )
        return animal

    @classmethod
    async def _get_characteristic_or_404(cls, characteristic_id: int):
        characteristic = await CharacteristicDAO.get_one_or_none_by_id(id=characteristic_id)
        if not characteristic:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Тип характеристики не найден",
            )
        return characteristic

    @classmethod
    async def get_values_by_animal(cls, animal_id: int, age_category_id: int):
        await cls._get_animal_or_404(animal_id)
        if not age_category_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Возрастная категория не определена",
            )

        rows = await cls.get_all("characteristic", "age_category", animal_id=animal_id)
        if not rows:
            return []

        grouped: dict[int, list] = {}
        for row in rows:
            grouped.setdefault(row.characteristic_id, []).append(row)

        selected = []
        for values in grouped.values():
            exact = next((v for v in values if v.age_category_id == age_category_id), None)
            if exact:
                selected.append(exact)
                continue

            selected.append(max(values, key=lambda v: int(v.age_category.code)))

        selected.sort(key=lambda v: (v.characteristic.name.lower(), v.characteristic.id))
        return selected

    @classmethod
    async def upsert_value(cls, animal_id: int, data: SetAnimalCharacteristicValue):
        animal = await cls._get_animal_or_404(animal_id)
        characteristic = await cls._get_characteristic_or_404(data.characteristic_id)

        if characteristic.zoo_id is not None and characteristic.zoo_id != animal.zoo_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Нельзя назначить характеристику другого зоопарка",
            )

        existing = await cls.get_one_or_none(
            animal_id=animal_id,
            characteristic_id=data.characteristic_id,
            age_category_id=data.age_category_id,
        )

        if existing:
            updated = await cls.update(id=existing.id, value=data.value.strip())
            return await cls._get_value_with_characteristic(updated.id)

        created = await cls.add(
            animal_id=animal_id,
            characteristic_id=data.characteristic_id,
            age_category_id=data.age_category_id,
            value=data.value.strip(),
        )
        return await cls._get_value_with_characteristic(created.id)

    @classmethod
    async def delete_value(cls, animal_id: int, characteristic_id: int, age_category_id: int | None = None):
        await cls._get_animal_or_404(animal_id)

        rows = await cls.get_all(
            animal_id=animal_id,
            characteristic_id=characteristic_id,
            **({"age_category_id": age_category_id} if age_category_id is not None else {}),
        )
        if not rows:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Характеристика у животного не найдена",
            )

        for row in rows:
            await cls.delete(id=row.id)
        return {"message": "Характеристика удалена у животного"}
