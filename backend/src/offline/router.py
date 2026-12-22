import mimetypes
from pathlib import Path as FilePath, PurePosixPath
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Path
from pydantic import BaseModel, Field
from sqlalchemy import or_, select

from src.animal.model import Animal
from src.audio.model import Audio
from src.config import settings
from src.database import async_session_maker
from src.description.model import Description
from src.user.dependencies import get_guest_or_user
from src.zoo.model import Zoo


router = APIRouter(prefix="/offline", tags=["Офлайн-пакеты"])
MAX_PACKAGE_BYTES = 32 * 1024 * 1024
MAX_IMAGE_BYTES = 3 * 1024 * 1024
MAX_AUDIO_BYTES = 16 * 1024 * 1024


class PackageRequest(BaseModel):
    animal_ids: list[int] = Field(min_length=1, max_length=9)


class Asset(BaseModel):
    path: str
    mime: str
    size: int


class Stop(BaseModel):
    animal_id: int
    name: str
    text: str | None
    image: Asset | None
    audio: Asset | None


class Package(BaseModel):
    zoo_id: int
    zoo_name: str
    age_category_id: int
    stops: list[Stop]
    media_bytes: int


def upload_asset(folder, name, category, limit):
    if not name or "\\" in name or "://" in name:
        return None
    name = name.lstrip("/")
    for prefix in (f"uploads/{folder}/", f"{folder}/"):
        if name.startswith(prefix):
            name = name[len(prefix):]
            break
    parts = PurePosixPath(name).parts
    if not parts or ".." in parts:
        return None
    directory = (settings.UPLOAD_DIR_PATH / folder).resolve()
    file = (directory / name).resolve()
    mime = mimetypes.guess_type(name)[0]
    if not file.is_relative_to(directory) or not mime or not mime.startswith(f"{category}/"):
        return None
    # Do not keep vector images with active content in a visitor's offline package.
    if mime == "image/svg+xml":
        return None
    try:
        if not file.is_file():
            return None
        size = file.stat().st_size
    except OSError:
        return None
    if not 0 < size <= limit:
        return None
    return Asset(path=f"/uploads/{quote(folder)}/{quote(name)}", mime=mime, size=size)


@router.post("/zoos/{zoo_id}/package", response_model=Package)
async def prepare_package(
    payload: PackageRequest,
    zoo_id: int = Path(gt=0),
    subject=Depends(get_guest_or_user),
):
    ids = list(dict.fromkeys(payload.animal_ids))
    if any(animal_id <= 0 for animal_id in ids) or len(ids) != len(payload.animal_ids):
        raise HTTPException(422, "Выберите разные остановки из плана прогулки.")
    age_id = subject.age_category_id
    if not age_id:
        raise HTTPException(422, "Сначала укажите возрастную категорию в профиле.")

    async with async_session_maker() as session:
        zoo_name = await session.scalar(select(Zoo.name).where(Zoo.id == zoo_id))
        if zoo_name is None:
            raise HTTPException(404, "Зоопарк не найден.")
        animals = {
            animal.id: animal for animal in (await session.scalars(
                select(Animal).where(Animal.id.in_(ids), Animal.zoo_id == zoo_id)
            )).all()
        }
        if set(ids) != animals.keys():
            raise HTTPException(422, "Не все остановки находятся в выбранном зоопарке.")

        kinds = {animal.kind_id for animal in animals.values()}
        descriptions = (await session.scalars(select(Description).where(
            Description.age_category_id == age_id,
            or_(Description.animal_id.in_(ids),
                Description.animal_id.is_(None) & Description.kind_id.in_(kinds)),
        ))).all()
        by_animal = {item.animal_id: item.text.strip() for item in descriptions if item.animal_id}
        by_kind = {item.kind_id: item.text.strip() for item in descriptions if item.animal_id is None}
        audios = {item.animal_id: item.audio_filepath for item in (
            await session.scalars(select(Audio).where(
                Audio.animal_id.in_(ids), Audio.age_category_id == age_id,
            ))
        ).all()}

    stops = []
    for animal_id in ids:
        animal = animals[animal_id]
        text = (
            by_animal.get(animal_id) or by_kind.get(animal.kind_id)
            or (animal.description_short or "").strip() or None
        )
        stops.append(Stop(
            animal_id=animal_id,
            name=animal.name,
            text=text,
            image=upload_asset(settings.ANIMAL_ICONS_DIR, animal.icon_filepath, "image", MAX_IMAGE_BYTES),
            audio=upload_asset(settings.AUDIO_FILES_DIR, audios.get(animal_id), "audio", MAX_AUDIO_BYTES),
        ))

    if not any(stop.text or stop.audio for stop in stops):
        raise HTTPException(422, "Для выбранных остановок пока нет текста или аудио.")
    media_bytes = sum(asset.size for stop in stops for asset in (stop.image, stop.audio) if asset)
    if media_bytes > MAX_PACKAGE_BYTES:
        raise HTTPException(422, "Пакет больше 32 МБ. Уберите несколько остановок и попробуйте снова.")
    return Package(zoo_id=zoo_id, zoo_name=zoo_name, age_category_id=age_id,
                   stops=stops, media_bytes=media_bytes)
