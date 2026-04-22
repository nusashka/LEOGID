import asyncio
from typing import Iterable

from sqlalchemy import select
from sqlalchemy.orm import configure_mappers

from src.classifiers.models import AgeCategory, City, House, Kind, QuestionType, Street
from src.database import async_session_maker
from src.animal.model import Animal
from src.audio.model import Audio
from src.characteristic.model import AnimalCharacteristic, Characteristic
from src.description.model import Description
from src.quiz.models import Question, Quiz, QuizAttempt, UserAnswer
from src.user.models import User, UserDevice
from src.verification.model import Verification
from src.zoo.model import Zoo


CLASSIFIERS: dict[type, list[dict[str, str]]] = {
    AgeCategory: [
        {"code": "1", "name": "5-7 лет", "description": "Дошкольники и младшие школьники"},
        {"code": "2", "name": "8-10 лет", "description": "Младшие школьники"},
        {"code": "3", "name": "11-12 лет", "description": "Средний школьный возраст"},
        {"code": "4", "name": "13-16 лет", "description": "Подростки"},
    ],
    City: [
        {"code": "101", "name": "Томск", "description": "Томская область, Россия"},
        {"code": "102", "name": "Новосибирск", "description": "Новосибирская область, Россия"},
        {"code": "103", "name": "Красноярск", "description": "Красноярский край, Россия"},
        {"code": "104", "name": "Екатеринбург", "description": "Свердловская область, Россия"},
        {"code": "105", "name": "Москва", "description": "Столица России"},
    ],
    Street: [
        {"code": "201", "name": "улица Ленина", "description": "Типичное российское название улицы"},
        {"code": "202", "name": "улица Гагарина", "description": "В честь Юрия Гагарина"},
        {"code": "203", "name": "Советская улица", "description": "Распространенное название улицы в России"},
        {"code": "204", "name": "улица Кирова", "description": "Распространенное название улицы в городах России"},
        {"code": "205", "name": "Молодежная улица", "description": "Популярное название жилых улиц"},
    ],
    House: [
        {"code": "301", "name": "дом 1", "description": "Первый дом"},
        {"code": "302", "name": "дом 7А", "description": "Дом с литерой"},
        {"code": "303", "name": "дом 12", "description": "Жилой дом"},
        {"code": "304", "name": "дом 25Б", "description": "Корпус или литерный дом"},
        {"code": "305", "name": "дом 101", "description": "Крупная нумерация"},
    ],
    Kind: [
        {"code": "401", "name": "Амурский тигр", "description": "Редкий хищник Дальнего Востока"},
        {"code": "402", "name": "Бурый медведь", "description": "Крупный лесной хищник России"},
        {"code": "403", "name": "Волк", "description": "Хищное млекопитающее семейства псовых"},
        {"code": "404", "name": "Рысь", "description": "Лесная кошка с кисточками на ушах"},
        {"code": "405", "name": "Полярная сова", "description": "Птица северных широт"},
        {"code": "406", "name": "Лось", "description": "Крупное копытное животное"},
    ],
    QuestionType: [
        {"code": "501", "name": "Один вариант", "description": "Вопрос с одним правильным ответом"},
        {"code": "502", "name": "Несколько вариантов", "description": "Вопрос с несколькими правильными ответами"},
        {"code": "503", "name": "Верно / неверно", "description": "Проверка утверждения на истинность"}
    ],
}


async def seed_classifier(model: type, items: Iterable[dict[str, str]]) -> None:
    created = 0
    skipped = 0
    updated = 0

    async with async_session_maker() as session:
        for item in items:
            stmt = select(model).where(model.code == item["code"])
            existing = (await session.execute(stmt)).scalar_one_or_none()

            if existing:
                changed = False
                if existing.name != item["name"]:
                    existing.name = item["name"]
                    changed = True
                if existing.description != item["description"]:
                    existing.description = item["description"]
                    changed = True
                if changed:
                    updated += 1
                else:
                    skipped += 1
                continue

            # Миграция старых данных: если запись с этим name уже есть, обновим ее code.
            by_name = (await session.execute(select(model).where(model.name == item["name"]))).scalar_one_or_none()
            if by_name:
                by_name.code = item["code"]
                by_name.description = item["description"]
                updated += 1
                continue

            session.add(model(**item))
            created += 1

        await session.commit()

    print(f"{model.__name__}: created={created}, updated={updated}, skipped={skipped}")


async def seed_all_classifiers() -> None:
    # В проекте много relationship("ModelName") между модулями.
    # Для standalone-скрипта нужно заранее зарегистрировать все мапперы.
    configure_mappers()

    for model, items in CLASSIFIERS.items():
        await seed_classifier(model, items)


if __name__ == "__main__":
    asyncio.run(seed_all_classifiers())
