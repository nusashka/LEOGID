from fastapi import Form
from pydantic import BaseModel, Field
from src.classifiers.schemas import ClassifierRead
from datetime import datetime


class GetAudio(BaseModel):
    id: int
    animal_id: int
    name: str
    age_category: ClassifierRead
    description: None | dict = None
    description_short: None | str = None
    audio_filepath: None | str = None
    duration: None | int = None
    order: None | int = None
    audio_url: None | str = None
    file_info: None | dict = None
    created_at: datetime
    
    class Config:
        from_attributes = True
        arbitrary_types_allowed = True


class AddAudio(BaseModel):
    animal_id: int = Field(..., gt=0)
    name: str = Field(..., min_length=2, max_length=255)
    age_category_id: int = Field(..., gt=0)
    description: None | dict = Field(None, description="Описание в JSON формате")
    description_short: None | str = Field(None, max_length=500)
    duration: None | int = Field(None, ge=0, description="Длительность в секундах")
    order: None | int = Field(0, ge=0)
    
    @classmethod
    def as_form(
        cls,
        animal_id: int = Form(...),
        name: str = Form(...),
        age_category_id: int = Form(...),
        description: str = Form(None),
        description_short: str = Form(None),
        duration: int = Form(None),
        order: int = Form(0)
    ):
        description_dict = None
        if description and description.strip():
            import json
            try:
                description_dict = json.loads(description)
            except json.JSONDecodeError:
                raise ValueError("Неверный формат JSON для description")
        
        return cls(
            animal_id=animal_id,
            name=name,
            age_category_id=age_category_id,
            description=description_dict,
            description_short=description_short if description_short and description_short.strip() else None,
            duration=duration if duration and duration > 0 else None,
            order=order
        )


class UpdateAudio(BaseModel):
    name: None | str = Field(None, min_length=2, max_length=255)
    age_category_id: None | int = Field(None, gt=0)
    description: None | dict = Field(None, description="Описание")
    description_short: None | str = Field(None, max_length=500)
    duration: None | int = Field(None, ge=0)
    order: None | int = Field(None, ge=0)
    
    @classmethod
    def as_form(
        cls,
        name: str = Form(None),
        age_category_id: int = Form(None),
        description: str = Form(None),
        description_short: str = Form(None),
        duration: int = Form(None),
        order: int = Form(None)
    ):
        name = name if name and name.strip() else None
        description_short = description_short if description_short and description_short.strip() else None
        
        description_dict = None
        if description and description.strip():
            import json
            try:
                description_dict = json.loads(description)
            except json.JSONDecodeError:
                raise ValueError("Неверный формат JSON для description")
        
        data = {}
        if name is not None:
            data['name'] = name
        if age_category_id is not None:
            data['age_category_id'] = age_category_id
        if description_dict is not None:
            data['description'] = description_dict
        if description_short is not None:
            data['description_short'] = description_short
        if duration is not None and duration > 0:
            data['duration'] = duration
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
    duration: None | int = None
    order: None | int = None
    
    class Config:
        from_attributes = True


class UploadAudioResponse(BaseModel):
    audio_filepath: str
    message: str = "Аудиофайл успешно загружен"


class AudioByAnimalResponse(BaseModel):
    animal_id: int
    animal_name: str
    audios: list[GetAudio]