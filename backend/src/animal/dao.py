from src.dao.base import BaseDAO
from src.animal.model import Animal


class AnimalDAO(BaseDAO):
    model = Animal