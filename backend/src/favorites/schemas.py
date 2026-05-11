from pydantic import BaseModel
from src.animal.schemas import GetAnimal
from src.zoo.schemas import GetZoo


class FavoriteAnimalsResponse(BaseModel):
    message: str = "ok"
    favorites: list[GetAnimal]


class FavoriteZooesResponse(BaseModel):
    message: str = "ok"
    favorites: list[GetZoo]


class FavoriteAnimalsByZoo(BaseModel):
    zoo: GetZoo
    animals: list[GetAnimal]


class FavoriteAnimalsByZooResponse(BaseModel):
    message: str = "ok"
    favorites: list[FavoriteAnimalsByZoo]


class FavoritesSummaryResponse(BaseModel):
    message: str = "ok"
    zooes: list[GetZoo]
    animals_by_zoo: list[FavoriteAnimalsByZoo]
