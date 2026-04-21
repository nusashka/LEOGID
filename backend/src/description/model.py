from sqlalchemy import ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship, Mapped, mapped_column
from src.database import Base, int_pk
from src.classifiers.models import AgeCategory


class Description(Base):
    __table_args__ = (
        UniqueConstraint('animal_id', 'age_category_id', name='uq_description_animal_age_category'),
    )
    
    id: Mapped[int_pk]
    animal_id: Mapped[int] = mapped_column(ForeignKey('animals.id', ondelete='CASCADE'))
    name: Mapped[str]
    age_category_id: Mapped[int] = mapped_column(
        ForeignKey('agecategories.id', ondelete='RESTRICT'),
        nullable=False
    )
    text: Mapped[str]
    age_category: Mapped["AgeCategory"] = relationship('AgeCategory')
    animal: Mapped['Animal'] = relationship('Animal', foreign_keys=[animal_id])