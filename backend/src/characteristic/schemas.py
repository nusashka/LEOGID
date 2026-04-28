from datetime import datetime

from fastapi import Form
from pydantic import BaseModel, ConfigDict, Field
from src.classifiers.schemas import ClassifierRead


class GetCharacteristic(BaseModel):
    id: int
    name: str
    unit: str | None = None
    icon_filepath: str | None = None
    icon_url: str | None = None
    zoo_id: int | None = None
    is_global: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AddCharacteristic(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    unit: str | None = Field(None, max_length=30)
    zoo_id: int | None = None

    @classmethod
    def as_form(
        cls,
        name: str = Form(...),
        unit: str = Form(None),
        zoo_id: int = Form(None),
    ):
        return cls(
            name=name,
            unit=unit if unit and unit.strip() else None,
            zoo_id=zoo_id if zoo_id is not None else None,
        )


class UpdateCharacteristic(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=120)
    unit: str | None = Field(None, max_length=30)
    zoo_id: int | None = Field(None, gt=0)

    @classmethod
    def as_form(
        cls,
        name: str = Form(None),
        unit: str = Form(None),
        zoo_id: int = Form(None),
    ):
        name = name if name and name.strip() else None
        unit = unit if unit and unit.strip() else None

        data = {}
        if name is not None:
            data["name"] = name
        if unit is not None:
            data["unit"] = unit
        if zoo_id is not None:
            data["zoo_id"] = zoo_id

        if not data:
            return cls()

        return cls(**data)


class SetAnimalCharacteristicValue(BaseModel):
    characteristic_id: int = Field(..., gt=0)
    age_category_id: int = Field(..., gt=0)
    value: str = Field(..., min_length=1, max_length=255)


class GetAnimalCharacteristicValue(BaseModel):
    id: int
    animal_id: int
    characteristic_id: int
    age_category_id: int
    value: str
    characteristic: GetCharacteristic
    age_category: ClassifierRead
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UploadCharacteristicIconResponse(BaseModel):
    icon_filepath: str
    message: str = "Иконка характеристики успешно загружена"
