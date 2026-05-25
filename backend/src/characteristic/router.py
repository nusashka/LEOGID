from fastapi import APIRouter, Body, Depends, File, Path, Query, UploadFile

from src.characteristic.logic import AnimalCharacteristicLogic, CharacteristicLogic
from src.characteristic.rb import RBCharacteristic
from src.characteristic.schemas import (
    AddCharacteristic,
    GetAnimalCharacteristicValue,
    GetCharacteristic,
    SetAnimalCharacteristicValue,
    UploadCharacteristicIconResponse,
    UpdateCharacteristic,
)
from src.user.dependencies import get_current_admin, get_guest_or_user


router = APIRouter(prefix="/characteristics", tags=["Характеристики"])


@router.get("/", summary="Получить список типов характеристик", response_model=list[GetCharacteristic])
async def get_characteristics(filters: RBCharacteristic = Depends(), user=Depends(get_guest_or_user)):
    return await CharacteristicLogic.get_characteristics(**filters.to_dict())


@router.post("/", summary="Добавить тип характеристики", response_model=GetCharacteristic)
async def add_characteristic(
    form_data: AddCharacteristic = Depends(AddCharacteristic.as_form),
    icon: UploadFile = File(None, description="Иконка характеристики"),
    user=Depends(get_current_admin),
):
    return await CharacteristicLogic.add_characteristic(form_data, icon=icon)


@router.put("/{id}", summary="Обновить тип характеристики", response_model=GetCharacteristic)
async def update_characteristic(
    id: int = Path(..., gt=0),
    form_data: UpdateCharacteristic = Depends(UpdateCharacteristic.as_form),
    icon: UploadFile = File(None, description="Новая иконка характеристики"),
    user=Depends(get_current_admin),
):
    return await CharacteristicLogic.update_characteristic(id=id, data=form_data, icon=icon)


@router.delete("/list", summary="Удалить список типов характеристик")
async def delete_characteristics(ids: list[int] = Body(...), user=Depends(get_current_admin)):
    return await CharacteristicLogic.delete_characteristics(ids=ids)


@router.delete("/all", summary="Удалить все типы характеристик")
async def delete_all_characteristics(user=Depends(get_current_admin)):
    return await CharacteristicLogic.delete_all_characteristics()


@router.delete("/{id}", summary="Удалить тип характеристики")
async def delete_characteristic(id: int = Path(..., gt=0), user=Depends(get_current_admin)):
    return await CharacteristicLogic.delete_characteristic(id=id)


@router.post("/{id}/icon", summary="Загрузить иконку характеристики", response_model=UploadCharacteristicIconResponse)
async def upload_icon(
    id: int = Path(..., gt=0),
    icon: UploadFile = File(..., description="Иконка характеристики"),
    user=Depends(get_current_admin),
):
    icon_filepath = await CharacteristicLogic.upload_icon(id=id, icon=icon)
    return UploadCharacteristicIconResponse(icon_filepath=icon_filepath)


@router.delete("/{id}/icon", summary="Удалить иконку характеристики")
async def delete_icon(id: int = Path(..., gt=0), user=Depends(get_current_admin)):
    return await CharacteristicLogic.delete_icon(id=id)


@router.get(
    "/animals/{animal_id}",
    summary="Список характеристик животного",
    response_model=list[GetAnimalCharacteristicValue],
)
async def get_animal_values(animal_id: int = Path(..., gt=0), user=Depends(get_guest_or_user)):
    return await AnimalCharacteristicLogic.get_values_by_animal(
        animal_id=animal_id,
        age_category_id=user.age_category_id,
    )


@router.post(
    "/animals/{animal_id}",
    summary="Добавить или обновить характеристику у животного",
    response_model=GetAnimalCharacteristicValue,
)
async def upsert_animal_value(
    data: SetAnimalCharacteristicValue,
    animal_id: int = Path(..., gt=0),
    user=Depends(get_current_admin),
):
    return await AnimalCharacteristicLogic.upsert_value(animal_id=animal_id, data=data)


@router.delete(
    "/animals/{animal_id}/{characteristic_id}",
    summary="Удалить характеристику у животного",
)
async def delete_animal_value(
    animal_id: int = Path(..., gt=0),
    characteristic_id: int = Path(..., gt=0),
    age_category_id: int | None = Query(None, gt=0),
    user=Depends(get_current_admin),
):
    return await AnimalCharacteristicLogic.delete_value(
        animal_id=animal_id,
        characteristic_id=characteristic_id,
        age_category_id=age_category_id,
    )
