from sqlalchemy import ForeignKey, Index, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from src.database import Base, int_pk
from src.config import settings
from src.media_paths import stored_upload_path
from src.classifiers.models import AgeCategory


class Characteristic(Base):
    __tablename__ = "characteristics"

    id: Mapped[int_pk]
    name: Mapped[str]
    unit: Mapped[str | None]
    icon_filepath: Mapped[str | None]
    zoo_id: Mapped[int | None] = mapped_column(ForeignKey("zooes.id", ondelete="CASCADE"), nullable=True)

    zoo: Mapped["Zoo"] = relationship("Zoo")
    animal_values: Mapped[list["AnimalCharacteristic"]] = relationship(
        "AnimalCharacteristic",
        back_populates="characteristic",
        cascade="all, delete-orphan",
    )

    @property
    def is_global(self) -> bool:
        return self.zoo_id is None
    
    @property
    def icon_url(self):
        if self.icon_filepath:
            return stored_upload_path(settings.CHARACTERISTIC_ICONS_DIR, self.icon_filepath)
        return None

    __table_args__ = (
        UniqueConstraint("name", "zoo_id", name="uq_characteristics_name_zoo_id"),
        Index("ix_characteristics_name", "name"),
    )


class AnimalCharacteristic(Base):
    __tablename__ = "animal_characteristics"

    id: Mapped[int_pk]
    animal_id: Mapped[int] = mapped_column(ForeignKey("animals.id", ondelete="CASCADE"))
    characteristic_id: Mapped[int] = mapped_column(ForeignKey("characteristics.id", ondelete="CASCADE"))
    age_category_id: Mapped[int] = mapped_column(
        ForeignKey("agecategories.id", ondelete="RESTRICT")
    )
    value: Mapped[str]

    animal: Mapped["Animal"] = relationship("Animal", back_populates="characteristic_values")
    characteristic: Mapped["Characteristic"] = relationship("Characteristic", back_populates="animal_values")
    age_category: Mapped["AgeCategory"] = relationship("AgeCategory")

    __table_args__ = (
        UniqueConstraint("animal_id", "characteristic_id", "age_category_id", name="uq_animal_characteristics_age_pair"),
        Index("ix_animal_characteristics_animal_id", "animal_id"),
        Index("ix_animal_characteristics_characteristic_id", "characteristic_id"),
        Index("ix_animal_characteristics_age_category_id", "age_category_id"),
    )
