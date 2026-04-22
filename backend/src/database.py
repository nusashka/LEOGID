from datetime import datetime
from sqlalchemy.sql.sqltypes import DateTime
from typing import Annotated
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncAttrs
from sqlalchemy.orm import DeclarativeBase, declared_attr, mapped_column, Mapped
from sqlalchemy import func
from src.config import get_db_url


DATABASE_URL = get_db_url()
engine = create_async_engine(DATABASE_URL)
async_session_maker = async_sessionmaker(engine, expire_on_commit=False)
def with_session(func):
    async def wrapper(*args, **kwargs):
        async with async_session_maker() as session:
            return await func(*args, session=session, **kwargs)
    return wrapper

#Настройка аннотаций
int_pk = Annotated[int, mapped_column(primary_key=True)]
created_at = Annotated[datetime, mapped_column(DateTime, server_default=func.now())]
updated_at = Annotated[datetime, mapped_column(DateTime, server_default=func.now(), onupdate=func.now())]
str_uniq = Annotated[str, mapped_column(unique=True, nullable=False)]
str_not_null = Annotated[str, mapped_column(nullable=False)]


class Base(DeclarativeBase, AsyncAttrs):
    __abstract__ = True
    created_at: Mapped[created_at]
    
    @declared_attr.directive
    def __tablename__(cls) -> str:
        name = cls.__name__.lower()

        # Специальные правила для слов, оканчивающихся на z
        if name.endswith("z"):
            return f"{name}zes"

        # y → ies
        if name.endswith("y") and not name.endswith(("ay", "ey", "iy", "oy", "uy")):
            return f"{name[:-1]}ies"

        # f → ves
        if name.endswith("fe"):
            return f"{name[:-2]}ves"
        if name.endswith("f"):
            return f"{name[:-1]}ves"

        # o → oes
        if name.endswith("o"):
            return f"{name}es"

        # s, x, z, ch, sh → es
        if name.endswith(("s", "x", "z", "ch", "sh")):
            return f"{name}es"

        # по умолчанию добавляем s
        return f"{name}s"