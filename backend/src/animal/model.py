from sqlalchemy import JSON, ForeignKey
from sqlalchemy.orm import relationship, Mapped, mapped_column
from src.database import Base, int_pk
from src.zoo.model import Zoo


class Animal(Base):
    id: Mapped[int_pk]
    kind: Mapped[str]
    name: Mapped[str]
    description: Mapped[dict | None] = mapped_column(JSON)
    description_short: Mapped[str | None]
    zoo_id: Mapped[int] = mapped_column(ForeignKey('zoos.id', ondelete="CASCADE"))
    icon_filepath: Mapped[str | None]
    
    zoo: Mapped['Zoo'] = relationship('Zoo', back_populates='animals')
    
    @property
    def icon_url(self):
        # Удобное свойство, которое вернет полный URL до иконки
        if self.icon_filepath:
            return f"/uploads/icons/{self.icon_filepath}"
        return None