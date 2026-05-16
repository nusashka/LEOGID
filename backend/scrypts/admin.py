import asyncio
from pathlib import Path
from sqlalchemy import select
from src.database import async_session_maker
from src.user.auth import get_pass_hashed
from src.user.models import User
from src.animal.model import Animal
from src.audio.model import Audio
from src.characteristic.model import AnimalCharacteristic, Characteristic
from src.classifiers.models import AgeCategory, City, House, Kind, QuestionType, Street
from src.database import async_session_maker
from src.description.model import Description
from src.favorites.model import user_favorite_animals
from src.photo.model import Photo
from src.quiz.models import Question, Quiz
from src.user.models import User, UserDevice
from src.userSessions.model import UserSession
from src.verification.model import Verification
from src.zoo.model import Zoo

async def create_admin():
    email = "admin@mail.ru"
    password = "admin1234"
    username = "admin"
    role = "admin"
    
    hashed_password = get_pass_hashed(password)
    print(f"🔐 Пароль захэширован")
    
    async with async_session_maker() as session:
        try:
            query = select(User).where(
                (User.email == email) | (User.username == username)
            )
            result = await session.execute(query)
            existing_user = result.scalar_one_or_none()
            
            if existing_user:
                print("❌ Пользователь с таким email или username уже существует!")
                print(f"Найден: {existing_user.email} / {existing_user.username}")
                return
            
            new_admin = User(
                email=email,
                password=hashed_password,
                username=username,
                role=role,
            )
            
            session.add(new_admin)
            await session.commit()
            
            print("✅ Админ успешно создан!")
            print(f"📧 Email: {email}")
            print(f"👤 Username: {username}")
            print(f"👑 Role: {role}")
            
        except Exception as e:
            print(f"❌ Ошибка: {e}")
            await session.rollback()

if __name__ == "__main__":
    asyncio.run(create_admin())
