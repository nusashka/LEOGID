from fastapi import APIRouter, Depends, File, Path, UploadFile
from src.user.dependencies import get_guest_or_user, get_current_admin
from src.zoo.logic import ZooLogic
from src.zoo.schemas import GetZoo, AddZoo, UpdateZoo, UploadIconResponse
from src.zoo.rb import RBZoo


router = APIRouter(prefix="/zoo", tags=["Зоопарки"])

@router.get("/", summary="Получить список зоопарков", response_model=list[GetZoo])
async def get_zoos(filters: RBZoo = Depends(), user: str = Depends(get_guest_or_user)):
    return await ZooLogic.get_all_zoos(**filters.to_dict())

@router.get("/{id}", summary="Получить зоопарк по id", response_model=GetZoo)
async def get_zoo_by_id(id: int = Path(..., gt=0), user: str = Depends(get_guest_or_user)):
    return await ZooLogic.get_zoo_by_id(id=id)

@router.post("/", summary="Добавить зоопарк", response_model=GetZoo)
async def add_zoo(form_data: AddZoo = Depends(AddZoo.as_form), 
                  file: UploadFile = File(None), 
                  gallery: list[UploadFile] = File(None),
                  user: str = Depends(get_current_admin)
                ):
    return await ZooLogic.add_zoo(zoo_data = form_data, icon=file, gallery_photos=gallery)

@router.delete("/{id}", summary="Удалить зоопарк")
async def delete_zoo(id: int = Path(..., gt=0), user: str = Depends(get_current_admin)):
    zoo = await ZooLogic.get_one_by_id(id=id)
    if zoo and zoo.icon_filepath:
        await ZooLogic.delete_icon(id=id)
    
    await ZooLogic.delete(id=id)
    return {"message": f"Зоопарк с id={id} удален"}

@router.put("/{id}", summary="Обновить зоопарк с иконкой", response_model=GetZoo)
async def update_zoo(
    id: int = Path(..., gt=0),
    form_data: UpdateZoo = Depends(UpdateZoo.as_form),
    icon: UploadFile = File(None, description="Новая иконка зоопарка"),
    gallery_photos: list[UploadFile] = File(None),
    user: str = Depends(get_current_admin)
):
    return await ZooLogic.update_zoo(id=id, update_data=form_data, icon=icon, gallery_photos=gallery_photos)

@router.post("/{id}/icon", summary="Загрузить иконку", response_model=UploadIconResponse)
async def upload_icon(
    id: int = Path(..., gt=0),
    icon: UploadFile = File(..., description="Иконка зоопарка"),
    user = Depends(get_current_admin)
):
    icon_url = await ZooLogic.upload_icon(id=id, icon=icon)
    return UploadIconResponse(icon_url=icon_url)

@router.delete("/{id}/icon", summary="Удалить иконку")
async def delete_icon(id: int = Path(..., gt=0), user = Depends(get_current_admin)):
    await ZooLogic.delete_icon(id=id)
    return {"message": f"Иконка зоопарка с id={id} удалена"}

@router.post("/{id}/gallery", summary="Загрузить галерею")
async def upload_gallery(
    id: int = Path(..., gt=0),
    photos: list[UploadFile] = File(..., description="Фото"),
    user=Depends(get_current_admin)
):
    return await ZooLogic.upload_gallery(id=id, photos=photos)

@router.delete("/{id}/gallery/{photo_idx}", summary="Удалить фото")
async def delete_gallery_photo(
    id: int = Path(..., gt=0),
    photo_idx: int = Path(..., ge=0, le=19),
    user=Depends(get_current_admin)
):
    return await ZooLogic.delete_gallery_photo(id=id, photo_idx=photo_idx)

@router.get("/{id}/gallery", summary="Галерея")
async def get_gallery(
    id: int = Path(..., gt=0),
    user=Depends(get_guest_or_user)
):
    return await ZooLogic.get_gallery(id=id)