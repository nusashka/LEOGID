from pydantic import BaseModel, Field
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
    icon_filename: str | None = None
    created_at: datetime
    
    class Config:
        from_attributes = True

class AddZoo(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    phone_num: str = Field(..., length=11)
    contact_info: dict | None = Field(None, description="Контактные данные в JSON формате")
    description: str | None = Field(None, max_length=1000)
    city_id: int = Field(..., gt=0)
    street_id: int = Field(..., gt=0)
    house_id: int = Field(..., gt=0)
    icon_filename: str | None = None

    @classmethod
    def as_form(
        cls,
        name: str = Field(...),
        phone_num: str = Field(...),
        contact_info: dict | None = None,
        description: str | None = None,
        city_id: int = Field(...),
        street_id: int = Field(...),
        house_id: int = Field(...),
        icon_filename: str | None = None,
    ):
        return cls(
            name=name,
            phone_num=phone_num,
            contact_info=contact_info,
            description=description,
            city_id=city_id,
            street_id=street_id,
            house_id=house_id,
            icon_filename=icon_filename
        )

class UpdateZoo(BaseModel):
    name: str | None = Field(None, min_length=2, max_length=200)
    phone_num: str | None = Field(None, min_length=5, max_length=20)
    contact_info: dict | None = None
    description: str | None = Field(None, max_length=1000)
    city_id: int | None = Field(None, gt=0)
    street_id: int | None = Field(None, gt=0)
    house_id: int | None = Field(None, gt=0)
    icon_filename: str | None = Field(None, min_length=1)


class ZooList(BaseModel):
    """Для списка зоопарков (без вложенных объектов, только ID)"""
    id: int
    name: str
    phone_num: str
    city_id: int
    street_id: int
    house_id: int
    icon_filename: str | None = None
    
    class Config:
        from_attributes = True
        
class UploadIconResponse(BaseModel):
    icon_filename: str
    message: str = "Иконка успешно загружена"