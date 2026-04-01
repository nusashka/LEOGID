# src/photo/router.py
from fastapi import APIRouter, Depends, File, Path, UploadFile
from src.user.dependencies import get_guest_or_user, get_current_admin
from src.photo.logic import PhotoLogic
from src.photo.schemas import PhotoResponse, AddPhoto, AddPhotoResponse, DeletePhotoResponse, PhotoListResponse
from src.photo.model import Photo


router = APIRouter(prefix="/photos", tags=["Фотографии"])


@router.get("/", summary="Получить фотографии объекта", response_model=list[PhotoListResponse])
async def get_photos(
    content_type: str,
    object_id: int = Path(..., gt=0),
    user: str = Depends(get_guest_or_user)
):
    photos = await PhotoLogic.get_photos(
        content_type=content_type,
        object_id=object_id
    )
    return photos


@router.get("/{photo_id}", summary="Получить фото по id", response_model=PhotoResponse)
async def get_photo_by_id(
    photo_id: int = Path(..., gt=0),
    user: str = Depends(get_guest_or_user)
):
    from sqlalchemy import select
    from src.database import async_session_maker
    
    async with async_session_maker() as session:
        result = await session.execute(
            select(Photo).where(Photo.id == photo_id)
        )
        photo = result.scalar_one_or_none()
        
        if not photo:
            from fastapi import HTTPException, status
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Фото не найдено"
            )
        
        return photo


@router.post("/", summary="Добавить фото", response_model=AddPhotoResponse)
async def add_photo(
    file: UploadFile = File(...),
    form_data: AddPhoto = Depends(AddPhoto.as_form),
    user: str = Depends(get_current_admin)
):
    photo = await PhotoLogic.add_photo(
        file=file,
        content_type=form_data.content_type,
        object_id=form_data.object_id,
        description=form_data.description
    )
    
    return AddPhotoResponse(
        id=photo.id,
        filename=photo.filename,
        file_path=photo.file_path,
        description=photo.description,
        content_type=photo.content_type,
        object_id=photo.object_id,
        message="Фото успешно добавлено"
    )


@router.delete("/{photo_id}", summary="Удалить фото", response_model=DeletePhotoResponse)
async def delete_photo(
    photo_id: int = Path(..., gt=0),
    user: str = Depends(get_current_admin)
):
    result = await PhotoLogic.delete_photo(photo_id=photo_id)
    return DeletePhotoResponse(
        id=photo_id,
        message="Фото успешно удалено"
    )