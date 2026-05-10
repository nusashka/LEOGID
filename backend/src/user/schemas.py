from pydantic import BaseModel, EmailStr, Field, ConfigDict
from datetime import datetime, timedelta


class SUserRegisterValidate(BaseModel):
    email: EmailStr
    password: str = Field(
        ...,
        min_length=5,
        max_length=50,
        description="Пароль от 5 до 50 символов"
    )
    username: str = Field(
        ...,
        min_length=3,
        max_length=20,
        description="Имя от 3 до 20 символов"
    )
    age_category_id: int | None = None
    current_zoo_id: int | None = None


class SUserAuth(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=5, max_length=50)


class SUserCurrentZoo(BaseModel):
    id: int
    name: str
    icon_filepath: str | None = None
    icon_url: str | None = None

    model_config = ConfigDict(from_attributes=True)


class SUser(BaseModel):
    id: int
    email: EmailStr
    username: str
    role: str
    age_category_id: int | None = None
    current_zoo_id: int | None = None
    zoo: SUserCurrentZoo | None = None
    email_verified: bool = False
    last_active_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class Guest(BaseModel):
    username: str
    is_guest: bool = True
    expires_at: datetime
    current_zoo_id: int | None = None

    @classmethod
    def create(cls):
        return cls(
            username="Guest",
            expires_at=datetime.now() + timedelta(hours=24)
        )


class SUserUpdate(BaseModel):
    username: str | None = Field(None, min_length=3, max_length=20)
    age_category_id: int | None = None
    current_zoo_id: int | None = None


class SUserSetCurrentZoo(BaseModel):
    current_zoo_id: int = Field(..., gt=0)


class SessionSubject(BaseModel):
    id: str | int
    role: str
    is_guest: bool
    age_category_id: int | None = None
    current_zoo_id: int | None = None