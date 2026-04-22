from sqlalchemy import ForeignKey, Index, text
from sqlalchemy.orm import relationship, Mapped, mapped_column
from src.database import Base, int_pk
from src.classifiers.models import AgeCategory, Kind


class Description(Base):
    __table_args__ = (
        Index(
            "uq_description_animal_age_category",
            "animal_id",
            "age_category_id",
            unique=True,
            postgresql_where=text("animal_id IS NOT NULL")
        ),
        Index(
            "uq_description_kind_age_category",
            "kind_id",
            "age_category_id",
            unique=True,
            postgresql_where=text("animal_id IS NULL")
        ),
    )

    id: Mapped[int_pk]
    animal_id: Mapped[int | None] = mapped_column(
        ForeignKey('animals.id', ondelete='CASCADE'),
        nullable=True
    )
    kind_id: Mapped[int] = mapped_column(
        ForeignKey('kinds.id', ondelete="CASCADE"),
        nullable=False
    )
    name: Mapped[str]
    age_category_id: Mapped[int] = mapped_column(
        ForeignKey('agecategories.id', ondelete='RESTRICT'),
        nullable=False
    )
    text: Mapped[str]

    age_category: Mapped["AgeCategory"] = relationship('AgeCategory')
    kind: Mapped["Kind"] = relationship("Kind")
    animal: Mapped['Animal'] = relationship('Animal', foreign_keys=[animal_id])