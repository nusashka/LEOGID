from fastapi import APIRouter, Depends, File, Path, Query, UploadFile, HTTPException, status
from typing import List
from fastapi.responses import FileResponse
from src.user.dependencies import get_current_user, get_current_admin
from src.photo.logic import PhotoLogic
from src.photo.schemas import (
    PhotoResponse, AddPhoto, UpdatePhoto, 
    AddPhotoResponse, DeletePhotoResponse, PhotoListResponse
)

router = APIRouter(prefix="/photos", tags=["Фото"])


@router.get("/", summary="Получить список фото", response_model=List[PhotoListResponse])
async def get_photos(
    content_type: str = Query(..., min_length=1, max_length=50, description="Тип объекта (animal, enclosure, employee и т.д.)"),
    object_id: int = Query(..., gt=0, description="ID объекта"),
    user: str = Depends(get_current_user)
):
    """Получить список фото по content_type и object_id"""
    return await PhotoLogic.get_photos(
        content_type=content_type,
        object_id=object_id
    )


@router.get("/{photo_id}", summary="Получить фото по id", response_model=PhotoResponse)
async def get_photo_by_id(
    photo_id: int = Path(..., gt=0),
    user: str = Depends(get_current_user)
):
    """Получить фото по ID"""
    photos = await PhotoLogic.get_photos(content_type="", object_id=0)
    photo = next((p for p in photos if p.id == photo_id), None)
    if not photo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Фото не найдено"
        )
    return photo


@router.get("/{photo_id}/file", summary="Получить файл фото")
async def get_photo_file(
    photo_id: int = Path(..., gt=0),
    user: str = Depends(get_current_user)
):
    """Получить файл фото для просмотра"""
    photos = await PhotoLogic.get_photos(content_type="", object_id=0)
    photo = next((p for p in photos if p.id == photo_id), None)
    if not photo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Фото не найдено"
        )
    return FileResponse(photo.file_path, media_type="image/jpeg")


@router.post("/", summary="Добавить фото", response_model=AddPhotoResponse)
async def add_photo(
    form_data: AddPhoto = Depends(AddPhoto.as_form),
    file: UploadFile = File(..., description="Файл фото"),
    user: str = Depends(get_current_admin)
):
    """Добавить новое фото (только для администратора)"""
    result = await PhotoLogic.add_photo(
        file=file,
        content_type=form_data.content_type,
        object_id=form_data.object_id,
        description=form_data.description
    )
    return AddPhotoResponse(
        id=result.id,
        filename=result.filename,
        file_path=result.file_path,
        description=result.description,
        content_type=result.content_type,
        object_id=result.object_id,
        message="Фото успешно добавлено"
    )


@router.put("/{photo_id}", summary="Обновить фото", response_model=PhotoResponse)
async def update_photo(
    photo_id: int = Path(..., gt=0),
    form_data: UpdatePhoto = Depends(UpdatePhoto.as_form),
    user: str = Depends(get_current_admin)
):
    """Обновить описание фото (только для администратора)"""
    # Получаем текущее фото
    photos = await PhotoLogic.get_photos(content_type="", object_id=0)
    photo = next((p for p in photos if p.id == photo_id), None)
    if not photo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Фото не найдено"
        )
    
    # Обновляем описание (нужно добавить метод update_photo в PhotoLogic)
    if form_data.description is not None:
        # TODO: вызвать метод обновления
        pass
    
    return photo


@router.delete("/{photo_id}", summary="Удалить фото", response_model=DeletePhotoResponse)
async def delete_photo(
    photo_id: int = Path(..., gt=0),
    user: str = Depends(get_current_admin)
):
    """Удалить фото (только для администратора)"""
    result = await PhotoLogic.delete_photo(photo_id)
    return DeletePhotoResponse(
        id=result["id"],
        message="Фото успешно удалено"
    )