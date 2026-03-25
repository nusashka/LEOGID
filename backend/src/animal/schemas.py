from fastapi import Form
from pydantic import BaseModel, Field
from src.classifiers.schemas import ClassifierRead
from src.zoo.schemas import GetZoo
from datetime import datetime
from typing import Optional

class GetAnimal(BaseModel):
    id: int
    kind: ClassifierRead
    name: str
    description: None | dict = None
    description_short: None | str = None
    zoo: GetZoo
    icon_filepath: None | str = None
    icon_url: None | str = None
    created_at: datetime
    
    class Config:
        from_attributes = True
        arbitrary_types_allowed = True

class AddAnimal(BaseModel):
    kind_id: int
    name: str = Field(..., min_length=2, max_length=60)
    description: None | dict = Field(None, description="Описание в JSON формате")
    description_short: None | str = Field(None, max_length=500)
    zoo_id: int = Field(..., gt=0)
    
    @classmethod
    def as_form(
        cls,
        kind_id: int = Form(...),
        name: str = Form(...),
        description: str = Form(None),
        description_short: str = Form(None),
        zoo_id: int = Form(...)
    ):
        description_dict = {}
        if description:
            import json
            try:
                description_dict = json.loads(description)
            except json.JSONDecodeError:
                raise ValueError("Неверный формат JSON для description")
        
        return cls(
            kind_id=kind_id,
            name=name,
            description=description_dict,
            description_short=description_short,
            zoo_id=zoo_id
        )

class UpdateAnimal(BaseModel):
    kind_id: None | int = None
    name: None | str = Field(None, min_length=2, max_length=200)
    description: None | dict = Field(None, description="Описание")
    description_short: None | str = Field(None, max_length=500)
    zoo_id: None | int = Field(None, gt=0)
    
    @classmethod
    def as_form(
        cls,
        kind_id: int = Form(None),
        name: str = Form(None),
        description: str = Form(None),
        description_short: str = Form(None),
        zoo_id: int = Form(None)
    ):
        kind_id = kind_id if kind_id and kind_id.strip() else None
        name = name if name and name.strip() else None
        description_short = description_short if description_short and description_short.strip() else None
        
        # Парсим JSON если есть
        description_dict = None
        if description and description.strip():
            import json
            try:
                description_dict = json.loads(description)
            except json.JSONDecodeError:
                raise ValueError("Неверный формат JSON для description")
        
        # Создаем словарь только с не-None значениями
        data = {}
        if kind_id is not None:
            data['kind_id'] = kind_id
        if name is not None:
            data['name'] = name
        if description_dict is not None:
            data['description'] = description_dict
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
    kind_id: str
    name: str
    zoo_id: int
    icon_filepath: None | str = None
    
    class Config:
        from_attributes = True
        
class UploadAnimalIconResponse(BaseModel):
    icon_filepath: str
    message: str = "Иконка животного успешно загружена"

class AnimalSearch(BaseModel):
    query: str
    limit: None | int = Field(..., le=20)