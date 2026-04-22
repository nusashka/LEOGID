import os
import shutil
import subprocess
import sys
import uuid
import itertools
from dataclasses import dataclass
from pathlib import Path

import asyncpg
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text


BACKEND_DIR = Path(__file__).resolve().parents[1]
PROJECT_ROOT = BACKEND_DIR.parent
VENV_BIN = PROJECT_ROOT / ".venv" / "bin"
TEST_DB_NAME = f"leogid_test_{uuid.uuid4().hex[:8]}"
TEST_UPLOAD_DIR = Path("/tmp") / f"leogid_uploads_{uuid.uuid4().hex[:8]}"
AGE_CODE_SEQUENCE = itertools.count(10)

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ["DB_HOST"] = "127.0.0.1"
os.environ["DB_PORT"] = "5433"
os.environ["DB_NAME"] = TEST_DB_NAME
os.environ["DB_USER"] = "root"
os.environ["DB_PASSWORD"] = "root"
os.environ["UPLOAD_DIR"] = str(TEST_UPLOAD_DIR)
os.environ["ZOO_ICONS_DIR"] = "zoo_icons"
os.environ["ANIMAL_ICONS_DIR"] = "animal_icons"
os.environ["QUIZ_ICONS_DIR"] = "quizes"
os.environ["PHOTOS_STORAGE_DIR"] = "photos"
os.environ["AUDIO_FILES_DIR"] = "audio"


async def _recreate_database():
    conn = await asyncpg.connect(
        host="127.0.0.1",
        port=5433,
        user="root",
        password="root",
        database="postgres",
    )
    try:
        await conn.execute(f'DROP DATABASE IF EXISTS "{TEST_DB_NAME}" WITH (FORCE)')
        await conn.execute(f'CREATE DATABASE "{TEST_DB_NAME}"')
    finally:
        await conn.close()


async def _drop_database():
    conn = await asyncpg.connect(
        host="127.0.0.1",
        port=5433,
        user="root",
        password="root",
        database="postgres",
    )
    try:
        await conn.execute(f'DROP DATABASE IF EXISTS "{TEST_DB_NAME}" WITH (FORCE)')
    finally:
        await conn.close()


@pytest_asyncio.fixture(scope="session", autouse=True)
async def integration_environment():
    await _recreate_database()
    TEST_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    env = os.environ.copy()
    subprocess.run(
        [str(VENV_BIN / "alembic"), "upgrade", "head"],
        cwd=BACKEND_DIR,
        env=env,
        check=True,
    )

    yield

    await _drop_database()
    shutil.rmtree(TEST_UPLOAD_DIR, ignore_errors=True)


@pytest_asyncio.fixture(scope="session")
async def app(integration_environment):
    import src.userSessions.schemas as user_session_schemas

    if not hasattr(user_session_schemas, "UserSessionResponse"):
        user_session_schemas.UserSessionResponse = user_session_schemas.UserSessionRead

    from src.service.email import EmailService

    async def _send_ok(cls, recipient: str, code: str) -> bool:
        return True

    EmailService.send_verification_code = classmethod(_send_ok)
    EmailService.send_reset_code = classmethod(_send_ok)

    from src.main import app as fastapi_app

    return fastapi_app


@pytest_asyncio.fixture(autouse=True)
async def clean_database(app):
    from src.database import Base, async_session_maker

    table_names = [table.name for table in reversed(Base.metadata.sorted_tables)]
    truncate_sql = "TRUNCATE TABLE " + ", ".join(table_names) + " RESTART IDENTITY CASCADE"

    async with async_session_maker() as session:
        await session.execute(text(truncate_sql))
        await session.commit()

    yield


@pytest_asyncio.fixture
async def client(app):
    transport = ASGITransport(app=app, raise_app_exceptions=False)
    async with AsyncClient(transport=transport, base_url="https://testserver") as ac:
        yield ac


@dataclass
class SeededRefs:
    age_category_id: int
    city_id: int
    street_id: int
    house_id: int
    kind_id: int
    question_type_id: int


@pytest_asyncio.fixture
async def db():
    from src.audio.model import Audio
    from src.classifiers.models import AgeCategory, City, House, Kind, QuestionType, Street
    from src.database import async_session_maker
    from src.description.model import Description
    from src.favorites.model import user_favorite_animals
    from src.photo.model import Photo
    from src.quiz.models import Question, Quiz, QuizAttempt, UserAnswer
    from src.user.auth import get_pass_hashed
    from src.user.models import User
    from src.userSessions.model import UserSession
    from src.verification.model import Verification
    from src.zoo.model import Zoo
    from src.animal.model import Animal

    class DBHelper:
        async def add(self, model, **values):
            async with async_session_maker() as session:
                obj = model(**values)
                session.add(obj)
                await session.commit()
                await session.refresh(obj)
                return obj

        async def scalar(self, sql: str):
            async with async_session_maker() as session:
                result = await session.execute(text(sql))
                return result.scalar_one()

        async def seed_age_category(self, code=None, name="Age"):
            numeric_code = str(code) if code is not None else str(next(AGE_CODE_SEQUENCE))
            return await self.add(AgeCategory, code=numeric_code, name=name, description=name)

        async def seed_user(
            self,
            *,
            email: str,
            password: str,
            username: str,
            age_category_id: int,
            role: str = "user",
            email_verified: bool = False,
        ):
            return await self.add(
                User,
                email=email,
                password=get_pass_hashed(password),
                username=username,
                age_category_id=age_category_id,
                role=role,
                email_verified=email_verified,
            )

        async def seed_refs(self) -> SeededRefs:
            age = await self.seed_age_category(code=700, name="Adult")
            city = await self.add(City, code="101", name="Tomsk", description="Tomsk")
            street = await self.add(Street, code="102", name="Lenina", description="Lenina")
            house = await self.add(House, code="1", name="1", description="1")
            kind = await self.add(Kind, code="103", name="Lion", description="Lion")
            question_type = await self.add(
                QuestionType,
                code="104",
                name="Single",
                description="Single choice",
            )
            return SeededRefs(
                age_category_id=age.id,
                city_id=city.id,
                street_id=street.id,
                house_id=house.id,
                kind_id=kind.id,
                question_type_id=question_type.id,
            )

        async def get_verification_code(self, user_id: int, code_type: str) -> str:
            async with async_session_maker() as session:
                result = await session.execute(
                    text(
                        "SELECT code FROM verifications "
                        "WHERE user_id = :user_id AND type = :code_type "
                        "ORDER BY id DESC LIMIT 1"
                    ),
                    {"user_id": user_id, "code_type": code_type},
                )
                return result.scalar_one()

    return DBHelper()


@pytest_asyncio.fixture
async def auth_helpers(client, db):
    async def _login(email: str, password: str, user_agent: str = "pytest-agent/1.0"):
        return await client.post(
            "/user/login/",
            json={"email": email, "password": password},
            headers={"user-agent": user_agent},
        )

    async def _seed_and_login(
        *,
        role: str = "user",
        email: str = None,
        password: str = "Password123",
        username: str = None,
        email_verified: bool = False,
    ):
        age = await db.seed_age_category(name=f"{role.title()} age")
        user = await db.seed_user(
            email=email or f"{role}_{uuid.uuid4().hex[:6]}@example.com",
            password=password,
            username=username or f"{role}_{uuid.uuid4().hex[:6]}",
            age_category_id=age.id,
            role=role,
            email_verified=email_verified,
        )
        response = await _login(user.email, password)
        return user, response

    return {"login": _login, "seed_and_login": _seed_and_login}
