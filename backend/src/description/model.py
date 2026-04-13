from sqlalchemy import JSON, ForeignKey
from sqlalchemy.orm import relationship, Mapped, mapped_column
from src.database import Base, int_pk


class Description(Base):
    id: Mapped[int_pk]
    animal_id: Mapped[int] = mapped_column(ForeignKey('animals.id', ondelete='CASCADE'))
    name: Mapped[str]
    age_category_id: Mapped[int] = mapped_column(
        ForeignKey('agecategories.id', ondelete='RESTRICT'),
        nullable=False, unique=True
    )
    text: Mapped[str]
    
    animal: Mapped['Animal'] = relationship('Animal', foreign_keys=[animal_id])