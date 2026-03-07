from pydantic import BaseModel, EmailStr, Field, ConfigDict
from datetime import datetime, timedelta


class SUserRegister(BaseModel):
    email: EmailStr
    username: str
    password: str
    age_category_id: int | None
    
    model_config = ConfigDict(
        from_attributes=True,
        extra='forbid'
    )


class SUserRegisterValidate(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=5, max_length=50, description='Пароль от 5 до 50 символов')
    username: str = Field(..., min_length=3, max_length=20, description="Имя от 3 до 20 символов")
    age_category_id: int | None
    
    model_config = ConfigDict(
        extra='forbid'
    )


class SUserAuth(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=5, max_length=50)
    
    model_config = ConfigDict(
        extra='forbid'
    )


class SUser(BaseModel):
    id: int
    email: EmailStr
    username: str
    age_category_id: int | None
    
    model_config = ConfigDict(
        from_attributes=True,
        extra='forbid'
    )


class Guest(BaseModel):
    username: str
    is_guest: bool = True
    expires_at: datetime
    
    model_config = ConfigDict(
        extra='forbid'
    )
    
    @classmethod
    def create(cls):
        return cls(
            username="Guest",
            expires_at=datetime.now() + timedelta(hours=24)
        )
        
class SUserUpdate(BaseModel):
    username: str | None = None
    age_category_id: int | None = None