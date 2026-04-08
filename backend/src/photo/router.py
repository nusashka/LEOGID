from fastapi import APIRouter, Depends, File, Path, Query, UploadFile, HTTPException, status
from typing import List
from fastapi.responses import FileResponse
from src.user.dependencies import get_current_user, get_current_admin
from src.audio.logic import AudioLogic
from src.audio.schemas import GetAudio, AddAudio, UpdateAudio, UploadAudioResponse
from src.audio.rb import RBAudio

router = APIRouter(prefix="/audio", tags=["Аудио"])


@router.get("/", summary="Получить список аудио", response_model=List[GetAudio])
async def get_audios(
    filters: RBAudio = Depends(),
    user: str = Depends(get_current_user)
):
    """Получить список аудио с фильтрацией по animal_id и age_category_id"""
    return await AudioLogic.get_all_audios(**filters.to_dict())

@router.get("/{id}", summary="Получить аудио по id", response_model=GetAudio)
async def get_audio_by_id(
    id: int = Path(..., gt=0),
    user: str = Depends(get_current_user)
):
    """Получить аудио по ID"""
    audio = await AudioLogic.get_audio(id=id)
    if not audio:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Audio not found"
        )
    return audio


@router.get("/{id}/stream", summary="Стримить аудио")
async def stream_audio(
    id: int = Path(..., gt=0),
    user: str = Depends(get_current_user)
):
    """Получить аудиофайл для прослушивания"""
    file_path = await AudioLogic.get_audio_file_path(id=id)
    return FileResponse(file_path, media_type="audio/mpeg")


@router.post("/", summary="Добавить аудио", response_model=GetAudio)
async def add_audio(
    form_data: AddAudio = Depends(AddAudio.as_form),
    audio_file: UploadFile = File(None, description="Аудиофайл"),
    user: str = Depends(get_current_admin)
):
    """Добавить новое аудио (только для администратора)"""
    return await AudioLogic.create_audio(
        audio_data=form_data,
        audio_file=audio_file
    )


@router.put("/{id}", summary="Обновить аудио", response_model=GetAudio)
async def update_audio(
    id: int = Path(..., gt=0),
    form_data: UpdateAudio = Depends(UpdateAudio.as_form),
    audio_file: UploadFile = File(None, description="Новый аудиофайл"),
    user: str = Depends(get_current_admin)
):
    """Обновить аудио (только для администратора)"""
    return await AudioLogic.update_audio(
        audio_id=id,
        audio_data=form_data,
        audio_file=audio_file
    )


@router.delete("/{id}", summary="Удалить аудио")
async def delete_audio(
    id: int = Path(..., gt=0),
    user: str = Depends(get_current_admin)
):
    """Удалить аудио (только для администратора)"""
    return await AudioLogic.delete_audio(id)


@router.post("/{id}/upload", summary="Загрузить аудиофайл", response_model=UploadAudioResponse)
async def upload_audio_file(
    id: int = Path(..., gt=0),
    audio_file: UploadFile = File(..., description="Аудиофайл"),
    user: str = Depends(get_current_admin)
):
    """Загрузить аудиофайл (только для администратора)"""
    filepath = await AudioLogic.upload_audio_file(id, audio_file)
    return UploadAudioResponse(
        audio_filepath=filepath,
        message="Audio file uploaded successfully"
    )


@router.delete("/{id}/file", summary="Удалить аудиофайл")
async def delete_audio_file(
    id: int = Path(..., gt=0),
    user: str = Depends(get_current_admin)
):
    """Удалить аудиофайл (только для администратора)"""
    return await AudioLogic.delete_audio_file(id)