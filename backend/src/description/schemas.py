from fastapi import Form
from pydantic import BaseModel, ConfigDict, Field
from datetime import datetime
from typing import Optional
from src.classifiers.schemas import ClassifierRead


class GetDescription(BaseModel):
    """Полная схема для получения описания"""
    id: int
    animal_id: int | None = None
    kind_id: int
    name: str
    age_category: ClassifierRead
    text: str
    created_at: Optional[datetime] = None
    
    model_config = ConfigDict(from_attributes=True, arbitrary_types_allowed=True)


class AddDescription(BaseModel):
    """Схема для добавления описания"""
    animal_id: int | None = None
    kind_id: int
    name: str = Field(..., min_length=2, max_length=255)
    age_category_id: int = Field(..., gt=0)
    text: str = Field(..., min_length=1, max_length=5000)
    
    @classmethod
    def as_form(
        cls,
        animal_id: int | None = Form(None),
        kind_id: int = Form(...),
        name: str = Form(...),
        age_category_id: int = Form(...),
        text: str = Form(...)
    ):
        return cls(
            animal_id=animal_id,
            kind_id=kind_id,
            name=name,
            age_category_id=age_category_id,
            text=text
        )


class UpdateDescription(BaseModel):
    """Схема для обновления описания"""
    name: Optional[str] = Field(None, min_length=2, max_length=255)
    age_category_id: Optional[int] = Field(None, gt=0)
    text: Optional[str] = Field(None, min_length=1, max_length=5000)
    
    @classmethod
    def as_form(
        cls,
        name: str = Form(None),
        age_category_id: int = Form(None),
        text: str = Form(None)
    ):
        # Очистка пустых строк
        name = name if name and name.strip() else None
        text = text if text and text.strip() else None
        
        data = {}
        if name is not None:
            data['name'] = name
        if age_category_id is not None:
            data['age_category_id'] = age_category_id
        if text is not None:
            data['text'] = text
        
        if not data:
            return cls()
        
        return cls(**data)


class DescriptionList(BaseModel):
    """Для списка описаний (краткая информация)"""
    id: int
    animal_id: int | None = None
    kind_id: int
    name: str
    age_category_id: int
    
    model_config = ConfigDict(from_attributes=True)


class DescriptionByAnimalResponse(BaseModel):
    """Ответ с описаниями по животному"""
    animal_id: int
    kind_id: int
    animal_name: str
    descriptions: list[GetDescription]
