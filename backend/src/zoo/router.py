from fastapi import APIRouter, Body, Depends, File, Path, Response, UploadFile
from src.user.dependencies import get_guest_or_user, get_current_admin, get_current_user
from src.zoo.logic import ZooLogic
from src.zoo.schemas import GetZoo, AddZoo, UpdateZoo, UserLocation, NearestZoo
from src.zoo.rb import RBZoo


router = APIRouter(prefix="/zoo", tags=["Зоопарки"])

@router.get("/", summary="Получить список зоопарков", response_model=list[GetZoo])
async def get_zoos(filters: RBZoo = Depends(), user: str = Depends(get_guest_or_user)):
    return await ZooLogic.get_all_zoos(**filters.to_dict())

@router.post('/nearest/', summary='Получить ближайший зоопарк', response_model=NearestZoo)
async def get_nearest_zoo(user_data: UserLocation, user=Depends(get_current_user)):
    return await ZooLogic.get_nearest_zoo(user_data.latitude, user_data.longitude)

@router.post('/set_current/{id}', summary='Установить текущий зоопарк')
async def set_current_zoo(
    response: Response,
    id: int = Path(..., gt=0),
    user=Depends(get_guest_or_user),
):
    return await ZooLogic.set_current_zoo(zoo_id=id, user=user, response=response)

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

@router.delete("/list", summary="Удалить список зоопарков")
async def delete_zoos(ids: list[int] = Body(...), user: str = Depends(get_current_admin)):
    return await ZooLogic.delete_zoos(ids=ids)

@router.delete("/all", summary="Удалить все зоопарки")
async def delete_all_zoos(user: str = Depends(get_current_admin)):
    return await ZooLogic.delete_all_zoos()

@router.delete("/{id}", summary="Удалить зоопарк")
async def delete_zoo(id: int = Path(..., gt=0), user: str = Depends(get_current_admin)):
    return await ZooLogic.delete_zoo(id=id)

@router.put("/{id}", summary="Обновить зоопарк с иконкой", response_model=GetZoo)
async def update_zoo(
    id: int = Path(..., gt=0),
    form_data: UpdateZoo = Depends(UpdateZoo.as_form),
    icon: UploadFile = File(None, description="Новая иконка зоопарка"),
    user: str = Depends(get_current_admin)
):
    return await ZooLogic.update_zoo(id=id, update_data=form_data, icon=icon)

@router.delete("/{id}/icon", summary="Удалить иконку")
async def delete_icon(id: int = Path(..., gt=0), user = Depends(get_current_admin)):
    await ZooLogic.delete_icon(id=id)
    return {"message": f"Иконка зоопарка с id={id} удалена"}
