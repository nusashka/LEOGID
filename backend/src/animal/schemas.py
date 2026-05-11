from fastapi import Form
from pydantic import BaseModel, ConfigDict, Field
from src.classifiers.schemas import ClassifierRead
from src.zoo.schemas import GetZoo
from datetime import datetime
from typing import Optional


class GetAnimal(BaseModel):
    id: int
    kind: ClassifierRead
    name: str
    description_short: str | None = None  # изменено: убрано description (JSON), оставлено только description_short
    zoo: GetZoo
    icon_filepath: str | None = None
    icon_url: str | None = None
    created_at: datetime
    
    model_config = ConfigDict(from_attributes=True, arbitrary_types_allowed=True)


class AddAnimal(BaseModel):
    kind_id: int = Field(..., gt=0)
    name: str = Field(..., min_length=2, max_length=60)
    description_short: str | None = Field(None, max_length=500)  # изменено: убрано description
    zoo_id: int = Field(..., gt=0)
    
    @classmethod
    def as_form(
        cls,
        kind_id: int = Form(...),
        name: str = Form(...),
        description_short: str = Form(None),
        zoo_id: int = Form(...)
    ):
        return cls(
            kind_id=kind_id,
            name=name,
            description_short=description_short if description_short and description_short.strip() else None,
            zoo_id=zoo_id
        )


class UpdateAnimal(BaseModel):
    kind_id: int | None = Field(None, gt=0)
    name: str | None = Field(None, min_length=2, max_length=200)
    description_short: str | None = Field(None, max_length=500)  # изменено: убрано description
    zoo_id: int | None = Field(None, gt=0)
    
    @classmethod
    def as_form(
        cls,
        kind_id: int = Form(None),
        name: str = Form(None),
        description_short: str = Form(None),
        zoo_id: int = Form(None)
    ):
        kind_id = kind_id if kind_id is not None else None
        name = name if name and name.strip() else None
        description_short = description_short if description_short and description_short.strip() else None
        
        data = {}
        if kind_id is not None:
            data['kind_id'] = kind_id
        if name is not None:
            data['name'] = name
        if description_short is not None:
            data['description_short'] = description_short
        if zoo_id is not None:
            data['zoo_id'] = zoo_id
        
        if not data:
            return cls()
        
        return cls(**data)


class AnimalList(BaseModel):
    """Для списка животных (без вложенных объектов)"""
    id: int
    kind_id: int  # исправлено: str → int (в модели ForeignKey на int)
    name: str
    zoo_id: int
    icon_filepath: str | None = None
    
    model_config = ConfigDict(from_attributes=True)


class UploadAnimalIconResponse(BaseModel):
    icon_filepath: str
    message: str = "Иконка животного успешно загружена"


class AnimalSearch(BaseModel):
    query: str = Field(..., min_length=1)
    limit: int | None = Field(20, le=20)  # исправлено: убран ..., так как есть значение по умолчанию
