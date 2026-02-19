import asyncio
from pathlib import Path
from sqlalchemy import select
from passlib.hash import bcrypt
from src.database import async_session_maker
from src.user.models import User

async def create_admin():
    email = "admin@mail.ru"
    password = "admin1234"
    username = "admin"
    role = "admin"
    
    hashed_password = bcrypt.hash(password)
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
                role=role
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