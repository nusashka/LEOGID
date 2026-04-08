from sqlalchemy import Column, ForeignKey, Table
from src.database import Base


user_favorite_animals = Table(
    'user_favorite_animals',
    Base.metadata,
    Column('user_id', ForeignKey('users.id', ondelete='CASCADE'), primary_key=True),
    Column('animal_id', ForeignKey('animals.id', ondelete='CASCADE'), primary_key=True)
)