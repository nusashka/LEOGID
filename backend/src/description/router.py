from fastapi import APIRouter, Body, Depends, HTTPException, Path, status
from src.user.dependencies import get_guest_or_user, get_current_admin
from src.description.logic import DescriptionLogic
from src.description.schemas import GetDescription, AddDescription, UpdateDescription
from src.description.rb import RBDescription


router = APIRouter(prefix="/description", tags=["Описания"])

@router.get("/", summary="Получить список описаний", response_model=list[GetDescription])
async def get_descriptions(
    filters: RBDescription = Depends(),
    user: str = Depends(get_guest_or_user)
):
    """Получить список описаний с фильтрацией по animal_id и age_category_id"""
    return await DescriptionLogic.get_all_with_relations(**filters.to_dict())

@router.get("/get_suitable_description", summary="Получить нужное описание", response_model=GetDescription)
async def get_description_for_animal(
    animal_id: int,
    user: str = Depends(get_guest_or_user)
):
    return await DescriptionLogic.get_suitable_description(age_category_id=user.age_category_id, animal_id=animal_id)

@router.get("/{id}", summary="Получить описание по id", response_model=GetDescription)
async def get_description_by_id(
    id: int = Path(..., gt=0),
    user: str = Depends(get_guest_or_user)
):
    """Получить описание по ID"""
    description = await DescriptionLogic.get_one_with_relations(id=id)
    if not description:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Description not found"
        )
    return description

@router.post("/", summary="Добавить описание", response_model=GetDescription)
async def add_description(
    form_data: AddDescription = Depends(AddDescription.as_form),
    user: str = Depends(get_current_admin)
):
    """Добавить новое описание (только для администратора)"""
    return await DescriptionLogic.create_description(**form_data.model_dump())

@router.put("/{id}", summary="Обновить описание", response_model=GetDescription)
async def update_description(
    id: int = Path(..., gt=0),
    form_data: UpdateDescription = Depends(UpdateDescription.as_form),
    user: str = Depends(get_current_admin)
):
    """Обновить описание (только для администратора)"""
    return await DescriptionLogic.update_description(id=id, **form_data.model_dump(exclude_unset=True))

@router.delete("/list", summary="Удалить список описаний")
async def delete_descriptions(
    ids: list[int] = Body(...),
    user: str = Depends(get_current_admin)
):
    """Удалить список описаний (только для администратора)"""
    deleted_count = await DescriptionLogic.delete_many(ids=ids)
    return {"message": f"Удалено описаний: {deleted_count}", "deleted_count": deleted_count}

@router.delete("/all", summary="Удалить все описания")
async def delete_all_descriptions(user: str = Depends(get_current_admin)):
    """Удалить все описания (только для администратора)"""
    deleted_count = await DescriptionLogic.delete_all()
    return {"message": f"Удалено описаний: {deleted_count}", "deleted_count": deleted_count}

@router.delete("/{id}", summary="Удалить описание")
async def delete_description(
    id: int = Path(..., gt=0),
    user: str = Depends(get_current_admin)
):
    """Удалить описание (только для администратора)"""
    return await DescriptionLogic.delete(id=id)
