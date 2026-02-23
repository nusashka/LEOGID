from src.database import Base, int_pk, str_uniq
from sqlalchemy.orm import Mapped, relationship


class AgeCategory(Base):
    id: Mapped[int_pk]
    code: Mapped[str_uniq]
    name: Mapped[str | None]
    description: Mapped[str | None]
    
    users: Mapped[list["User"]] = relationship(back_populates="age_category")
    
class City(Base):
    id: Mapped[int_pk]
    code: Mapped[str]
    name: Mapped[str]
    description: Mapped[str | None]


class Street(Base):
    id: Mapped[int_pk]
    code: Mapped[str]
    name: Mapped[str]
    description: Mapped[str | None]


class House(Base):
    id: Mapped[int_pk]
    code: Mapped[str]
    name: Mapped[str]
    description: Mapped[str | None]