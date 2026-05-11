from fastapi import Form
from pydantic import BaseModel, ConfigDict, Field
from src.classifiers.schemas import ClassifierRead
from datetime import datetime


class GetZoo(BaseModel):
    id: int
    name: str
    phone_num: str
    contact_info: dict | None = None
    description: str | None = None
    city: ClassifierRead
    street: ClassifierRead
    house: ClassifierRead

    latitude: float | None = None
    longitude: float | None = None

    icon_filepath: str | None = None
    icon_url: str | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True, arbitrary_types_allowed=True)


class AddZoo(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    phone_num: str = Field(..., min_length=11, max_length=11)
    contact_info: dict | None = Field(None, description="Контактные данные в JSON формате")
    description: str | None = Field(None, max_length=1000)
    city_id: int = Field(..., gt=0)
    street_id: int = Field(..., gt=0)
    house_id: int = Field(..., gt=0)

    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)

    @classmethod
    def as_form(
        cls,
        name: str = Form(...),
        phone_num: str = Form(...),
        contact_info: str = Form(None),
        description: str = Form(None),
        city_id: int = Form(...),
        street_id: int = Form(...),
        house_id: int = Form(...),
        latitude: float = Form(...),
        longitude: float = Form(...),
    ):
        contact_info_dict = None

        if contact_info:
            import json
            try:
                contact_info_dict = json.loads(contact_info)
            except json.JSONDecodeError:
                raise ValueError("Неверный формат JSON для contact_info")

        return cls(
            name=name,
            phone_num=phone_num,
            contact_info=contact_info_dict,
            description=description,
            city_id=city_id,
            street_id=street_id,
            house_id=house_id,
            latitude=latitude,
            longitude=longitude,
        )


class UpdateZoo(BaseModel):
    name: None | str = Field(None, min_length=2, max_length=200)
    phone_num: None | str = Field(None, min_length=5, max_length=20)
    contact_info: None | dict = Field(None, description="Контактные данные")
    description: None | str = Field(None, max_length=1000)
    city_id: None | int = Field(None, gt=0)
    street_id: None | int = Field(None, gt=0)
    house_id: None | int = Field(None, gt=0)

    latitude: None | float = Field(None, ge=-90, le=90)
    longitude: None | float = Field(None, ge=-180, le=180)

    @classmethod
    def as_form(
        cls,
        name: str = Form(None),
        phone_num: str = Form(None),
        contact_info: str = Form(None),
        description: str = Form(None),
        city_id: int = Form(None),
        street_id: int = Form(None),
        house_id: int = Form(None),
        latitude: float = Form(None),
        longitude: float = Form(None),
    ):
        name = name if name and name.strip() else None
        phone_num = phone_num if phone_num and phone_num.strip() else None
        description = description if description and description.strip() else None

        contact_info_dict = None

        if contact_info and contact_info.strip():
            import json
            try:
                contact_info_dict = json.loads(contact_info)
            except json.JSONDecodeError:
                raise ValueError("Неверный формат JSON для contact_info")

        data = {}

        if name is not None:
            data["name"] = name
        if phone_num is not None:
            data["phone_num"] = phone_num
        if contact_info_dict is not None:
            data["contact_info"] = contact_info_dict
        if description is not None:
            data["description"] = description
        if city_id is not None:
            data["city_id"] = city_id
        if street_id is not None:
            data["street_id"] = street_id
        if house_id is not None:
            data["house_id"] = house_id
        if latitude is not None:
            data["latitude"] = latitude
        if longitude is not None:
            data["longitude"] = longitude

        if not data:
            return cls()

        return cls(**data)


class ZooList(BaseModel):
    """Для списка зоопарков без вложенных объектов, только ID"""
    id: int
    name: str
    phone_num: str
    city_id: int
    street_id: int
    house_id: int

    latitude: float | None = None
    longitude: float | None = None

    icon_filepath: str | None = None

    model_config = ConfigDict(from_attributes=True)


class UploadIconResponse(BaseModel):
    icon_filepath: str
    message: str = "Иконка успешно загружена"


class UserLocation(BaseModel):
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)


class NearestZoo(BaseModel):
    zoo: GetZoo
    distance_km: float
