from fastapi import Form
from pydantic import BaseModel, ConfigDict, Field
from datetime import datetime
from src.classifiers.schemas import ClassifierRead


class GetAudio(BaseModel):
    id: int
    animal_id: int
    name: str
    age_category: ClassifierRead
    description: str | None = None
    audio_filepath: str | None = None
    order: int | None = None
    created_at: datetime
    
    model_config = ConfigDict(from_attributes=True, arbitrary_types_allowed=True)


class AddAudio(BaseModel):
    animal_id: int = Field(..., gt=0)
    name: str = Field(..., min_length=2, max_length=255)
    age_category_id: int = Field(..., gt=0)
    description: str | None = Field(None, max_length=1000, description="Описание аудио")
    order: int | None = Field(0, ge=0)
    
    @classmethod
    def as_form(
        cls,
        animal_id: int = Form(...),
        name: str = Form(...),
        age_category_id: int = Form(...),
        description: str = Form(None),
        order: int = Form(0)
    ):
        return cls(
            animal_id=animal_id,
            name=name,
            age_category_id=age_category_id,
            description=description if description and description.strip() else None,
            order=order
        )


class UpdateAudio(BaseModel):
    name: str | None = Field(None, min_length=2, max_length=255)
    age_category_id: int | None = Field(None, gt=0)
    description: str | None = Field(None, max_length=1000)
    order: int | None = Field(None, ge=0)
    
    @classmethod
    def as_form(
        cls,
        name: str = Form(None),
        age_category_id: int = Form(None),
        description: str = Form(None),
        order: int = Form(None)
    ):
        name = name if name and name.strip() else None
        description = description if description and description.strip() else None
        
        data = {}
        if name is not None:
            data['name'] = name
        if age_category_id is not None:
            data['age_category_id'] = age_category_id
        if description is not None:
            data['description'] = description
        if order is not None:
            data['order'] = order
        
        if not data:
            return cls()
        
        return cls(**data)


class AudioList(BaseModel):
    """Для списка аудио (без вложенных объектов)"""
    id: int
    animal_id: int
    name: str
    age_category_id: int
    order: int | None = None
    
    model_config = ConfigDict(from_attributes=True)


class UploadAudioResponse(BaseModel):
    audio_filepath: str
    message: str = "Аудиофайл успешно загружен"


class AudioByAnimalResponse(BaseModel):
    animal_id: int
    animal_name: str
    audios: list[GetAudio]
