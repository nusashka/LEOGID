from fastapi import APIRouter, Body, Depends, File, Path, Query, UploadFile
from src.user.dependencies import get_guest_or_user, get_current_admin
from src.animal.logic import AnimalLogic
from src.animal.schemas import GetAnimal, AddAnimal, UpdateAnimal, AnimalList, UploadAnimalIconResponse
from src.animal.rb import RBAnimal

router = APIRouter(prefix="/animals", tags=["Животные"])

@router.get("/", summary="Получить список животных", response_model=list[GetAnimal] | list[AnimalList])
async def get_animals(filters: RBAnimal = Depends(), user: str = Depends(get_guest_or_user)):
    return await AnimalLogic.get_all_animals(**filters.to_dict())

@router.get("/search", summary="Поиск животных", response_model=list[GetAnimal])
async def search_animals(
    query: str = Query(..., min_length=2, description="артем слон"),
    limit: int = Query(20, ge=1, le=20),
    user: str = Depends(get_guest_or_user)
):
    return await AnimalLogic.search_animals(query=query, limit=limit)

@router.get("/{id}", summary="Получить животное по id", response_model=GetAnimal)
async def get_animal_by_id(id: int = Path(..., gt=0), user: str = Depends(get_guest_or_user)):
    return await AnimalLogic.get_animal_by_id(id=id)

@router.post("/", summary="Добавить животное", response_model=GetAnimal)
async def add_animal(form_data: AddAnimal = Depends(AddAnimal.as_form), icon: UploadFile = File(None), user: str = Depends(get_current_admin)):
    return await AnimalLogic.add_animal(animal_data=form_data, icon=icon)

@router.put("/{id}", summary="Обновить животное с иконкой", response_model=GetAnimal)
async def update_animal(
    id: int = Path(..., gt=0),
    form_data: UpdateAnimal = Depends(UpdateAnimal.as_form),
    icon: UploadFile = File(None, description="Новая иконка животного"),
    user: str = Depends(get_current_admin)
):
    return await AnimalLogic.update_animal(id=id, update_data=form_data, icon=icon)

@router.delete("/list", summary="Удалить список животных")
async def delete_animals(ids: list[int] = Body(...), user: str = Depends(get_current_admin)):
    return await AnimalLogic.delete_animals(ids=ids)

@router.delete("/all", summary="Удалить всех животных")
async def delete_all_animals(user: str = Depends(get_current_admin)):
    return await AnimalLogic.delete_all_animals()

@router.delete("/{id}", summary="Удалить животное")
async def delete_animal(id: int = Path(..., gt=0), user: str = Depends(get_current_admin)):
    return await AnimalLogic.delete_animal(id=id)

@router.post("/{id}/icon", summary="Загрузить иконку", response_model=UploadAnimalIconResponse)
async def upload_icon(
    id: int = Path(..., gt=0),
    icon: UploadFile = File(..., description="Иконка животного"),
    user: str = Depends(get_current_admin)
):
    icon_filepath = await AnimalLogic.upload_icon(id=id, icon=icon)
    return UploadAnimalIconResponse(icon_filepath=icon_filepath)

@router.delete("/{id}/icon", summary="Удалить иконку")
async def delete_icon(id: int = Path(..., gt=0), user: str = Depends(get_current_admin)):
    return await AnimalLogic.delete_icon(id=id)
