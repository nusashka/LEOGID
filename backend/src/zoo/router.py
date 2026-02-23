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

@router.post("/", summary="Добавить зоопарк", response_model=AddZoo)
async def add_zoo(form_data: AddZoo, user: str = Depends(get_current_admin)):
    return await ZooLogic.add(**form_data.model_dump())

@router.delete("/{id}", summary="Удалить зоопарк")
async def delete_zoo(id: int = Path(..., gt=0), user: str = Depends(get_current_admin)):
    await ZooLogic.delete(id=id)
    return {"message": f"Зоопарк с id={id} удалено"}

@router.put("/{id}", summary="Обновить зоопарк", response_model=UpdateZoo)
async def update_zoo(zoo: UpdateZoo, id: int = Path(..., gt=0), user: str = Depends(get_current_admin)):
    values = zoo.model_dump(exclude_unset=True)
    await ZooLogic.update_zoo(id=id, **values)
    return values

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