from fastapi import APIRouter, Body, Depends, Path, HTTPException, status
from src.user.dependencies import get_current_user 
from src.favorites.logic import FavoritesLogic
from src.favorites.schemas import (
    FavoriteAnimalsByZooResponse,
    FavoriteAnimalsResponse,
    FavoriteZooesResponse,
    FavoritesSummaryResponse,
)


router = APIRouter(prefix="/favorites", tags=["Избранное"])

@router.get("/summary", summary="Получить избранные зоопарки и животных по зоопаркам", response_model=FavoritesSummaryResponse)
async def get_favorites_summary(user=Depends(get_current_user)):
    return await FavoritesLogic.get_fav_summary(user_id=user.id)

@router.post("/animals/{animal_id}", summary="Добавить животное в избранное")
async def add_animal_to_favorites(
    animal_id: int = Path(..., gt=0, description="ID животного"),
    user=Depends(get_current_user)
):
    result = await FavoritesLogic.add_to_fav(user_id=user.id, animal_id=animal_id)
    if result.get('message') == 'already_exists':
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Уже в избранном")
    return result

@router.delete("/animals/list", summary="Удалить список животных из избранного")
async def remove_animals_from_favorites(
    animal_ids: list[int] = Body(...),
    user=Depends(get_current_user)
):
    return await FavoritesLogic.del_animals_from_fav(user_id=user.id, animal_ids=animal_ids)

@router.delete("/animals/all", summary="Удалить всех животных из избранного")
async def remove_all_animals_from_favorites(user=Depends(get_current_user)):
    return await FavoritesLogic.del_all_animals_from_fav(user_id=user.id)

@router.delete("/animals/{animal_id}", summary="Удалить животное из избранного")
async def remove_animal_from_favorites(
    animal_id: int = Path(..., gt=0, description="ID животного"),
    user=Depends(get_current_user)
):
    result = await FavoritesLogic.del_from_fav(user_id=user.id, animal_id=animal_id)
    if not result.get('deleted', False):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Не найдено в избранном")
    return result

@router.get("/animals", summary="Получить избранные животные", response_model=FavoriteAnimalsResponse)
async def get_favorite_animals(user=Depends(get_current_user)):
    return await FavoritesLogic.get_fav(user_id=user.id)

@router.get("/animals/by-zoo", summary="Получить избранные животные, сгруппированные по зоопаркам", response_model=FavoriteAnimalsByZooResponse)
async def get_favorite_animals_by_zoo(user=Depends(get_current_user)):
    return await FavoritesLogic.get_fav_animals_by_zoo(user_id=user.id)

@router.post("/zooes/{zoo_id}", summary="Добавить зоопарк в избранное")
async def add_zoo_to_favorites(
    zoo_id: int = Path(..., gt=0, description="ID зоопарка"),
    user=Depends(get_current_user)
):
    result = await FavoritesLogic.add_zoo_to_fav(user_id=user.id, zoo_id=zoo_id)
    if result.get('message') == 'already_exists':
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Уже в избранном")
    return result

@router.delete("/zooes/list", summary="Удалить список зоопарков из избранного")
async def remove_zooes_from_favorites(
    zoo_ids: list[int] = Body(...),
    user=Depends(get_current_user)
):
    return await FavoritesLogic.del_zooes_from_fav(user_id=user.id, zoo_ids=zoo_ids)

@router.delete("/zooes/all", summary="Удалить все зоопарки из избранного")
async def remove_all_zooes_from_favorites(user=Depends(get_current_user)):
    return await FavoritesLogic.del_all_zooes_from_fav(user_id=user.id)

@router.delete("/zooes/{zoo_id}", summary="Удалить зоопарк из избранного")
async def remove_zoo_from_favorites(
    zoo_id: int = Path(..., gt=0, description="ID зоопарка"),
    user=Depends(get_current_user)
):
    result = await FavoritesLogic.del_zoo_from_fav(user_id=user.id, zoo_id=zoo_id)
    if not result.get('deleted', False):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Не найдено в избранном")
    return result

@router.get("/zooes", summary="Получить избранные зоопарки", response_model=FavoriteZooesResponse)
async def get_favorite_zooes(user=Depends(get_current_user)):
    return await FavoritesLogic.get_fav_zooes(user_id=user.id)

@router.post("/{animal_id}", summary="Добавить животное в избранное")
async def add_to_favorites(
    animal_id: int = Path(..., gt=0, description="ID животного"),
    user=Depends(get_current_user)
):
    result = await FavoritesLogic.add_to_fav(user_id=user.id, animal_id = animal_id)
    if result.get('message') == 'already_exists':
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Уже в избранном")
    return result

@router.delete("/{animal_id}", summary="Удалить животное из избранного")
async def remove_from_favorites(
    animal_id: int = Path(..., gt=0, description="ID животного"),
    user=Depends(get_current_user)
):
    result = await FavoritesLogic.del_from_fav(user_id=user.id, animal_id=animal_id)
    if not result.get('deleted', False):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Не найдено в избранном")
    return result

@router.get("/", summary="Получить избранные животные", response_model=FavoriteAnimalsResponse)
async def get_favorites(
    user=Depends(get_current_user)
):
    return await FavoritesLogic.get_fav(user_id=user.id)
