from sqlalchemy import func, or_, select

from src.animal.model import Animal
from src.characteristic.model import AnimalCharacteristic, Characteristic
from src.classifiers.models import Kind
from src.database import with_session
from src.description.model import Description
from src.guide.evidence import (
    MAX_DESCRIPTION_LENGTH,
    MAX_EXCERPT_LENGTH,
    Material,
    description_excerpts,
    usable_excerpt,
)
from src.guide.schemas import GuideSource


@with_session
async def load_material(animal_id: int, age_category_id: int, session) -> Material | None:
    animal = (await session.execute(
        select(Animal.name, Animal.kind_id, Animal.zoo_id, Kind.name.label("kind_name"))
        .join(Kind, Kind.id == Animal.kind_id)
        .where(Animal.id == animal_id)
    )).one_or_none()
    if animal is None:
        return None

    # No broader species/age fallback: only editorial material shown for this animal and age.
    description = (await session.execute(
        select(Description.id, Description.name, func.substr(Description.text, 1, MAX_DESCRIPTION_LENGTH + 1))
        .where(
            Description.animal_id == animal_id,
            Description.kind_id == animal.kind_id,
            Description.age_category_id == age_category_id,
        )
        .order_by(Description.id)
        .limit(1)
    )).one_or_none()
    excerpts = ()
    if description:
        row_id, title, text = description
        excerpts = tuple(
            GuideSource(kind="description", id=row_id, title=title.strip(), excerpt=quote)
            for quote in description_excerpts(text)
        )

    rows = (await session.execute(
        select(
            AnimalCharacteristic.id,
            Characteristic.name,
            func.substr(AnimalCharacteristic.value, 1, MAX_EXCERPT_LENGTH + 1),
            Characteristic.unit,
        )
        .join(Characteristic, Characteristic.id == AnimalCharacteristic.characteristic_id)
        .where(
            AnimalCharacteristic.animal_id == animal_id,
            AnimalCharacteristic.age_category_id == age_category_id,
            or_(Characteristic.zoo_id.is_(None), Characteristic.zoo_id == animal.zoo_id),
        )
        .order_by(AnimalCharacteristic.id)
        .limit(32)
    )).all()
    facts = tuple(
        GuideSource(kind="characteristic", id=row_id, title=title.strip(), excerpt=value.strip(), unit=unit)
        for row_id, title, value, unit in rows
        if title.strip() and len(value) <= MAX_EXCERPT_LENGTH and usable_excerpt(value.strip())
    )
    return Material(tuple(name for name in (animal.name, animal.kind_name) if name), excerpts, facts)
