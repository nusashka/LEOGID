from fastapi import APIRouter, Depends, Path, HTTPException, status
from src.user.dependencies import get_current_user 
from src.favorites.logic import FavoritesLogic


router = APIRouter(prefix="/favorites", tags=["Избранное"])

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

@router.get("/", summary="Получить избранные животные")
async def get_favorites(
    user=Depends(get_current_user)
):
    return await FavoritesLogic.get_fav(user_id=user.id)