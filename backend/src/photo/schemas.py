# src/photo/schemas.py
from fastapi import Form
from pydantic import BaseModel, Field
from datetime import datetime


class PhotoResponse(BaseModel):
    id: int
    filename: str
    file_path: str
    description: str | None = None
    content_type: str
    object_id: int
    created_at: datetime
    
    class Config:
        from_attributes = True


class AddPhoto(BaseModel):
    content_type: str = Field(..., min_length=1, max_length=50, description="Тип объекта (animal, enclosure, employee и т.д.)")
    object_id: int = Field(..., gt=0, description="ID объекта")
    description: str | None = Field(None, max_length=500, description="Описание фото")
    
    @classmethod
    def as_form(
        cls,
        content_type: str = Form(...),
        object_id: int = Form(...),
        description: str = Form(None)
    ):
        return cls(
            content_type=content_type,
            object_id=object_id,
            description=description
        )


class UpdatePhoto(BaseModel):
    description: str | None = Field(None, max_length=500, description="Описание фото")
    
    @classmethod
    def as_form(
        cls,
        description: str = Form(None)
    ):
        description = description if description and description.strip() else None
        
        data = {}
        if description is not None:
            data['description'] = description
        
        if not data:
            return cls()
        
        return cls(**data)


class AddPhotoResponse(BaseModel):
    id: int
    filename: str
    file_path: str
    description: str | None = None
    content_type: str
    object_id: int
    message: str = "Фото успешно добавлено"
    
    class Config:
        from_attributes = True


class DeletePhotoResponse(BaseModel):
    id: int
    message: str = "Фото успешно удалено"


class PhotoListResponse(BaseModel):
    id: int
    filename: str
    file_path: str
    description: str | None = None
    content_type: str
    object_id: int
    
    class Config:
        from_attributes = True