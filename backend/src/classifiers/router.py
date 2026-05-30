from fastapi import APIRouter, Body, Depends, HTTPException, Path
from .schemas import (
    ClassifierCreate,
    ClassifierRead,
    ClassifierUpdate
)
from .logic import ClassifierLogic
from .models import AgeCategory, Street, City, House, Kind, QuestionType
from src.user.dependencies import get_current_user

router = APIRouter(prefix="/classifiers", tags=["Классификаторы"])

MODEL_MAP = {
    "AgeCategory": AgeCategory,
    "City": City,
    "Street": Street,
    "House": House,
    "Kind": Kind,
    "QuestionType": QuestionType
}

@router.post("/{classifier}", summary="Добавить запись в классификатор", response_model=ClassifierRead)
async def create_classifier_item(classifier: str, data: ClassifierCreate, user: str = Depends(get_current_user)):
    model = MODEL_MAP.get(classifier)
    if not model:
        raise HTTPException(status_code=404, detail="Классификатор не найден")
    ClassifierLogic.model = model
    return await ClassifierLogic.create(user=user, **data.model_dump())

@router.get("", summary="Получить список доступных классификаторов")
async def get_classifiers():
    return [
        {
            "title": key,
            "model": value.__name__
        }
        for key, value in MODEL_MAP.items()
    ]

@router.get("/{classifier}", response_model=list[ClassifierRead])
async def get_all(classifier: str):
    model = MODEL_MAP.get(classifier)
    if not model:
        raise HTTPException(status_code=404, detail="Классификатор не найден")
    ClassifierLogic.model = model
    return await ClassifierLogic.get()

@router.get("/{classifier}/{id}", response_model=ClassifierRead)
async def get_one(classifier: str, id: int = Path(..., gt=0)):
    model = MODEL_MAP.get(classifier)
    if not model:
        raise HTTPException(status_code=404, detail="Классификатор не найден")
    ClassifierLogic.model = model
    return await ClassifierLogic.get_one_or_none_by_id(id=id)

@router.put("/{classifier}/{id}", response_model=ClassifierUpdate)
async def update(classifier: str, id: int = Path(..., gt=0), data: ClassifierUpdate = ..., user: str = Depends(get_current_user)):
    model = MODEL_MAP.get(classifier)
    if not model:
        raise HTTPException(status_code=404, detail="Классификатор не найден")
    ClassifierLogic.model = model
    values = data.model_dump(exclude_unset=True)
    await ClassifierLogic.update_classifier(user=user, id=id, **values)
    return values

@router.delete("/{classifier}/list")
async def delete_list(classifier: str, ids: list[int] = Body(...), user: str = Depends(get_current_user)):
    ClassifierLogic.model = MODEL_MAP[classifier]
    return await ClassifierLogic.delete_classifiers(user=user, ids=ids)

@router.delete("/{classifier}/all")
async def delete_all(classifier: str, user: str = Depends(get_current_user)):
    ClassifierLogic.model = MODEL_MAP[classifier]
    return await ClassifierLogic.delete_all_classifiers(user=user)

@router.post("/{classifier}/{id}")
async def delete(classifier: str, id: int = Path(..., gt=0), user: str = Depends(get_current_user)):
    model = MODEL_MAP.get(classifier)
    if not model:
        raise HTTPException(status_code=404, detail="Классификатор не найден")
    ClassifierLogic.model = model
    return await ClassifierLogic.delete_classifier(user=user, id=id)
