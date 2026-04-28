import asyncio
from collections.abc import Sequence

from sqlalchemy import and_, select
from sqlalchemy.orm import configure_mappers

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


async def _get_or_create(session, model, where_clause, values: dict):
    existing = (await session.execute(select(model).where(where_clause))).scalar_one_or_none()
    if existing:
        return existing, False

    obj = model(**values)
    session.add(obj)
    await session.flush()
    return obj, True


def _pick(ids: Sequence[int], idx: int) -> int:
    return ids[idx % len(ids)]


async def seed_entities() -> None:
    configure_mappers()

    async with async_session_maker() as session:
        age_ids = list((await session.execute(select(AgeCategory.id).order_by(AgeCategory.id))).scalars().all())
        city_ids = list((await session.execute(select(City.id).order_by(City.id))).scalars().all())
        street_ids = list((await session.execute(select(Street.id).order_by(Street.id))).scalars().all())
        house_ids = list((await session.execute(select(House.id).order_by(House.id))).scalars().all())
        kind_ids = list((await session.execute(select(Kind.id).order_by(Kind.id))).scalars().all())
        question_type_ids = list((await session.execute(select(QuestionType.id).order_by(QuestionType.id))).scalars().all())

        if not all([age_ids, city_ids, street_ids, house_ids, kind_ids, question_type_ids]):
            raise RuntimeError(
                "Сначала заполните классификаторы: python -m scrypts.classifiers"
            )

        counters = {
            "Zoo": [0, 0],
            "Animal": [0, 0],
            "Characteristic": [0, 0],
            "AnimalCharacteristic": [0, 0],
            "Description": [0, 0],
            "Audio": [0, 0],
            "Photo": [0, 0],
            "Quiz": [0, 0],
            "Question": [0, 0],
        }

        zoo_samples = [
            {
                "name": "Demo Zoo Alpha",
                "phone_num": "70000000001",
                "contact_info": {"email": "alpha@demo.zoo", "site": "https://alpha.demo"},
                "description": "Тестовый зоопарк Alpha",
                "city_id": _pick(city_ids, 0),
                "street_id": _pick(street_ids, 0),
                "house_id": _pick(house_ids, 0),
                "icon_filepath": None,
                "gallery": [],
            },
            {
                "name": "Demo Zoo Beta",
                "phone_num": "70000000002",
                "contact_info": {"email": "beta@demo.zoo", "site": "https://beta.demo"},
                "description": "Тестовый зоопарк Beta",
                "city_id": _pick(city_ids, 1),
                "street_id": _pick(street_ids, 1),
                "house_id": _pick(house_ids, 1),
                "icon_filepath": None,
                "gallery": [],
            },
        ]

        zoos: list[Zoo] = []
        for sample in zoo_samples:
            obj, created = await _get_or_create(session, Zoo, Zoo.name == sample["name"], sample)
            zoos.append(obj)
            counters["Zoo"][0 if created else 1] += 1

        animal_samples = [
            {
                "name": "Demo Animal Alpha",
                "kind_id": _pick(kind_ids, 0),
                "description_short": "Тестовое животное Alpha",
                "zoo_id": zoos[0].id,
                "icon_filepath": None,
            },
            {
                "name": "Demo Animal Beta",
                "kind_id": _pick(kind_ids, 1),
                "description_short": "Тестовое животное Beta",
                "zoo_id": zoos[1].id,
                "icon_filepath": None,
            },
        ]

        animals: list[Animal] = []
        for sample in animal_samples:
            obj, created = await _get_or_create(session, Animal, Animal.name == sample["name"], sample)
            animals.append(obj)
            counters["Animal"][0 if created else 1] += 1

        characteristic_samples = [
            {"name": "Demo Weight", "unit": "kg", "icon_filepath": None, "zoo_id": None},
            {"name": "Demo Favorite Toy", "unit": None, "icon_filepath": None, "zoo_id": zoos[0].id},
        ]

        characteristics: list[Characteristic] = []
        for sample in characteristic_samples:
            where = and_(Characteristic.name == sample["name"])
            if sample["zoo_id"] is None:
                where = and_(where, Characteristic.zoo_id.is_(None))
            else:
                where = and_(where, Characteristic.zoo_id == sample["zoo_id"])

            obj, created = await _get_or_create(session, Characteristic, where, sample)
            characteristics.append(obj)
            counters["Characteristic"][0 if created else 1] += 1

        animal_characteristic_samples = [
            {
                "animal_id": animals[0].id,
                "characteristic_id": characteristics[0].id,
                "value": "180",
            },
            {
                "animal_id": animals[1].id,
                "characteristic_id": characteristics[0].id,
                "value": "220",
            },
        ]

        for sample in animal_characteristic_samples:
            where = and_(
                AnimalCharacteristic.animal_id == sample["animal_id"],
                AnimalCharacteristic.characteristic_id == sample["characteristic_id"],
            )
            _, created = await _get_or_create(session, AnimalCharacteristic, where, sample)
            counters["AnimalCharacteristic"][0 if created else 1] += 1

        description_samples = [
            {
                "animal_id": animals[0].id,
                "name": "Demo Description Alpha",
                "age_category_id": _pick(age_ids, 0),
                "kind_id": animals[0].kind_id,
                "text": "Описание для младшей группы.",
            },
            {
                "animal_id": animals[1].id,
                "name": "Demo Description Beta",
                "age_category_id": _pick(age_ids, 1),
                "kind_id": animals[1].kind_id,
                "text": "Описание для средней группы.",
            },
        ]

        for sample in description_samples:
            where = and_(
                Description.animal_id == sample["animal_id"],
                Description.age_category_id == sample["age_category_id"],
            )
            _, created = await _get_or_create(session, Description, where, sample)
            counters["Description"][0 if created else 1] += 1

        audio_samples = [
            {
                "animal_id": animals[0].id,
                "name": "Demo Audio Alpha",
                "age_category_id": _pick(age_ids, 0),
                "description": "Аудио для младшей группы.",
                "audio_filepath": "demo_audio_alpha.mp3",
                "order": 1,
            },
            {
                "animal_id": animals[1].id,
                "name": "Demo Audio Beta",
                "age_category_id": _pick(age_ids, 1),
                "description": "Аудио для средней группы.",
                "audio_filepath": "demo_audio_beta.mp3",
                "order": 1,
            },
        ]

        for sample in audio_samples:
            where = and_(
                Audio.animal_id == sample["animal_id"],
                Audio.age_category_id == sample["age_category_id"],
            )
            _, created = await _get_or_create(session, Audio, where, sample)
            counters["Audio"][0 if created else 1] += 1

        photo_samples = [
            {
                "filename": "demo_animal_alpha.jpg",
                "file_path": "photos/demo_animal_alpha.jpg",
                "description": "Тестовое фото Alpha",
                "content_type": "animal",
                "object_id": animals[0].id,
            },
            {
                "filename": "demo_animal_beta.jpg",
                "file_path": "photos/demo_animal_beta.jpg",
                "description": "Тестовое фото Beta",
                "content_type": "animal",
                "object_id": animals[1].id,
            },
        ]

        for sample in photo_samples:
            _, created = await _get_or_create(session, Photo, Photo.filename == sample["filename"], sample)
            counters["Photo"][0 if created else 1] += 1

        quiz_samples = [
            {
                "title": "Demo Quiz Alpha",
                "description": "Тестовая викторина Alpha",
                "icon_filepath": None,
                "age_category_id": _pick(age_ids, 0),
                "animal_id": animals[0].id,
                "total_questions": 1,
                "is_active": True,
            },
            {
                "title": "Demo Quiz Beta",
                "description": "Тестовая викторина Beta",
                "icon_filepath": None,
                "age_category_id": _pick(age_ids, 1),
                "animal_id": animals[1].id,
                "total_questions": 1,
                "is_active": True,
            },
        ]

        quizzes: list[Quiz] = []
        for sample in quiz_samples:
            where = Quiz.title == sample["title"]
            obj, created = await _get_or_create(session, Quiz, where, sample)
            quizzes.append(obj)
            counters["Quiz"][0 if created else 1] += 1

        question_samples = [
            {
                "quiz_id": quizzes[0].id,
                "text": "Demo question alpha?",
                "question_type_id": _pick(question_type_ids, 0),
                "answers": ["A", "B", "C"],
                "correct_answers": ["A"],
                "explanation": "Потому что A.",
                "hint": "Подумай про A.",
                "points": 10,
                "order": 1,
                "is_active": True,
            },
            {
                "quiz_id": quizzes[1].id,
                "text": "Demo question beta?",
                "question_type_id": _pick(question_type_ids, 1),
                "answers": ["X", "Y", "Z"],
                "correct_answers": ["Y"],
                "explanation": "Потому что Y.",
                "hint": "Подумай про Y.",
                "points": 10,
                "order": 1,
                "is_active": True,
            },
        ]

        for sample in question_samples:
            where = and_(Question.quiz_id == sample["quiz_id"], Question.order == sample["order"])
            _, created = await _get_or_create(session, Question, where, sample)
            counters["Question"][0 if created else 1] += 1

        await session.commit()

    print("Seed completed:")
    for model_name, (created, skipped) in counters.items():
        print(f"{model_name}: created={created}, skipped={skipped}")

    print("Skipped by design (depend on users): Verification, UserSession, QuizAttempt, UserAnswer, Favorites")


if __name__ == "__main__":
    asyncio.run(seed_entities())
