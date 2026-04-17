import asyncio
from typing import Iterable

from sqlalchemy import select

from src.classifiers.models import AgeCategory, City, House, Kind, QuestionType, Street
from src.database import async_session_maker


CLASSIFIERS: dict[type, list[dict[str, str]]] = {
    AgeCategory: [
        {"code": "1", "name": "5-7 лет", "description": "Дошкольники и младшие школьники"},
        {"code": "2", "name": "8-10 лет", "description": "Младшие школьники"},
        {"code": "3", "name": "11-12 лет", "description": "Средний школьный возраст"},
        {"code": "4", "name": "13-16 лет", "description": "Подростки"},
    ],
    City: [
        {"code": "tomsk", "name": "Томск", "description": "Томская область, Россия"},
        {"code": "novosibirsk", "name": "Новосибирск", "description": "Новосибирская область, Россия"},
        {"code": "krasnoyarsk", "name": "Красноярск", "description": "Красноярский край, Россия"},
        {"code": "ekaterinburg", "name": "Екатеринбург", "description": "Свердловская область, Россия"},
        {"code": "moscow", "name": "Москва", "description": "Столица России"},
    ],
    Street: [
        {"code": "lenina", "name": "улица Ленина", "description": "Типичное российское название улицы"},
        {"code": "gagarina", "name": "улица Гагарина", "description": "В честь Юрия Гагарина"},
        {"code": "sovetskaya", "name": "Советская улица", "description": "Распространенное название улицы в России"},
        {"code": "kirova", "name": "улица Кирова", "description": "Распространенное название улицы в городах России"},
        {"code": "molodezhnaya", "name": "Молодежная улица", "description": "Популярное название жилых улиц"},
    ],
    House: [
        {"code": "1", "name": "дом 1", "description": "Первый дом"},
        {"code": "7a", "name": "дом 7А", "description": "Дом с литерой"},
        {"code": "12", "name": "дом 12", "description": "Жилой дом"},
        {"code": "25b", "name": "дом 25Б", "description": "Корпус или литерный дом"},
        {"code": "101", "name": "дом 101", "description": "Крупная нумерация"},
    ],
    Kind: [
        {"code": "amur_tiger", "name": "Амурский тигр", "description": "Редкий хищник Дальнего Востока"},
        {"code": "brown_bear", "name": "Бурый медведь", "description": "Крупный лесной хищник России"},
        {"code": "wolf", "name": "Волк", "description": "Хищное млекопитающее семейства псовых"},
        {"code": "lynx", "name": "Рысь", "description": "Лесная кошка с кисточками на ушах"},
        {"code": "polar_owl", "name": "Полярная сова", "description": "Птица северных широт"},
        {"code": "elk", "name": "Лось", "description": "Крупное копытное животное"},
    ],
    QuestionType: [
        {"code": "single_choice", "name": "Один вариант", "description": "Вопрос с одним правильным ответом"},
        {"code": "multiple_choice", "name": "Несколько вариантов", "description": "Вопрос с несколькими правильными ответами"},
        {"code": "true_false", "name": "Верно / неверно", "description": "Проверка утверждения на истинность"}
    ],
}


async def seed_classifier(model: type, items: Iterable[dict[str, str]]) -> None:
    created = 0
    skipped = 0

    async with async_session_maker() as session:
        for item in items:
            stmt = select(model).where(model.code == item["code"])
            existing = (await session.execute(stmt)).scalar_one_or_none()

            if existing:
                skipped += 1
                continue

            session.add(model(**item))
            created += 1

        await session.commit()

    print(f"{model.__name__}: created={created}, skipped={skipped}")


async def seed_all_classifiers() -> None:
    for model, items in CLASSIFIERS.items():
        await seed_classifier(model, items)


if __name__ == "__main__":
    asyncio.run(seed_all_classifiers())
