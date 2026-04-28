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
            raise RuntimeError("Сначала заполните классификаторы: python -m scrypts.classifiers")
        if len(age_ids) < 4:
            raise RuntimeError("Нужно минимум 4 возрастные категории в классификаторе AgeCategory")

        counters = {
            "Zoo": [0, 0],
            "Animal": [0, 0],
            "Characteristic": [0, 0],
            "AnimalCharacteristic": [0, 0],
            "Description": [0, 0],
            "Audio": [0, 0],
            "Quiz": [0, 0],
            "Question": [0, 0],
        }

        zoos: list[Zoo] = []
        for i in range(10):
            sample = {
                "name": f"Demo Zoo {i + 1:02d}",
                "phone_num": f"7000000{i + 1:04d}",
                "contact_info": {
                    "email": f"zoo{i + 1:02d}@demo.zoo",
                    "site": f"https://demo-zoo-{i + 1:02d}.local",
                },
                "description": f"Тестовый зоопарк №{i + 1}",
                "city_id": _pick(city_ids, i),
                "street_id": _pick(street_ids, i),
                "house_id": _pick(house_ids, i),
                "icon_filepath": None,
                "gallery": [],
            }
            obj, created = await _get_or_create(session, Zoo, Zoo.name == sample["name"], sample)
            zoos.append(obj)
            counters["Zoo"][0 if created else 1] += 1

        characteristic_specs = [
            ("Вес", "кг"),
            ("Рост", "см"),
            ("Скорость", "км/ч"),
            ("Продолжительность жизни", "лет"),
        ]
        characteristics: list[Characteristic] = []
        for name, unit in characteristic_specs:
            sample = {"name": name, "unit": unit, "icon_filepath": None, "zoo_id": None}
            where = and_(Characteristic.name == name, Characteristic.zoo_id.is_(None))
            obj, created = await _get_or_create(session, Characteristic, where, sample)
            characteristics.append(obj)
            counters["Characteristic"][0 if created else 1] += 1

        animals: list[Animal] = []
        animals_per_zoo = 10
        for zoo_idx, zoo in enumerate(zoos):
            for local_idx in range(animals_per_zoo):
                global_idx = zoo_idx * animals_per_zoo + local_idx
                sample = {
                    "name": f"Demo Animal {global_idx + 1:03d}",
                    "kind_id": _pick(kind_ids, global_idx),
                    "description_short": f"Тестовое животное #{global_idx + 1}",
                    "zoo_id": zoo.id,
                    "icon_filepath": None,
                }
                obj, created = await _get_or_create(session, Animal, Animal.name == sample["name"], sample)
                animals.append(obj)
                counters["Animal"][0 if created else 1] += 1

        for idx, animal in enumerate(animals):
            for age_idx, age_id in enumerate(age_ids):
                for char_idx, characteristic in enumerate(characteristics):
                    value_num = 50 + (idx % 35) * 3 + (age_idx + 1) * 7 + char_idx * 11
                    sample = {
                        "animal_id": animal.id,
                        "characteristic_id": characteristic.id,
                        "age_category_id": age_id,
                        "value": str(value_num),
                    }
                    where = and_(
                        AnimalCharacteristic.animal_id == animal.id,
                        AnimalCharacteristic.characteristic_id == characteristic.id,
                        AnimalCharacteristic.age_category_id == age_id,
                    )
                    _, created = await _get_or_create(session, AnimalCharacteristic, where, sample)
                    counters["AnimalCharacteristic"][0 if created else 1] += 1

                description_sample = {
                    "animal_id": animal.id,
                    "name": f"Описание {animal.name} ({age_idx + 1})",
                    "age_category_id": age_id,
                    "kind_id": animal.kind_id,
                    "text": f"{animal.name}: адаптированное описание для возрастной категории {age_idx + 1}.",
                }
                description_where = and_(
                    Description.animal_id == animal.id,
                    Description.age_category_id == age_id,
                )
                _, created = await _get_or_create(session, Description, description_where, description_sample)
                counters["Description"][0 if created else 1] += 1

                audio_sample = {
                    "animal_id": animal.id,
                    "name": f"Аудио {animal.name} ({age_idx + 1})",
                    "age_category_id": age_id,
                    "description": f"Аудио для {animal.name}, возрастная категория {age_idx + 1}",
                    "audio_filepath": None,
                    "order": 1,
                }
                audio_where = and_(
                    Audio.animal_id == animal.id,
                    Audio.age_category_id == age_id,
                )
                _, created = await _get_or_create(session, Audio, audio_where, audio_sample)
                counters["Audio"][0 if created else 1] += 1

            for age_idx, age_id in enumerate(age_ids):
                quiz_sample = {
                    "title": f"Викторина {animal.name} ({age_idx + 1})",
                    "description": f"Вопросы про {animal.name} для возрастной категории {age_idx + 1}",
                    "icon_filepath": None,
                    "age_category_id": age_id,
                    "animal_id": animal.id,
                    "total_questions": 2,
                    "is_active": True,
                }
                quiz_where = and_(
                    Quiz.animal_id == animal.id,
                    Quiz.age_category_id == age_id,
                    Quiz.title == quiz_sample["title"],
                )
                quiz, created = await _get_or_create(session, Quiz, quiz_where, quiz_sample)
                counters["Quiz"][0 if created else 1] += 1

                for q_order in [1, 2]:
                    question_sample = {
                        "quiz_id": quiz.id,
                        "text": f"{animal.name}: вопрос {q_order} для возрастной категории {age_idx + 1}?",
                        "question_type_id": _pick(question_type_ids, q_order - 1),
                        "answers": ["A", "B", "C"],
                        "correct_answers": ["A" if q_order == 1 else "B"],
                        "explanation": f"Объяснение к вопросу {q_order} про {animal.name}",
                        "hint": f"Подсказка к вопросу {q_order}",
                        "points": 10,
                        "order": q_order,
                        "is_active": True,
                    }
                    q_where = and_(Question.quiz_id == quiz.id, Question.order == q_order)
                    _, q_created = await _get_or_create(session, Question, q_where, question_sample)
                    counters["Question"][0 if q_created else 1] += 1

        await session.commit()

    print("Seed completed:")
    for model_name, (created, skipped) in counters.items():
        print(f"{model_name}: created={created}, skipped={skipped}")


if __name__ == "__main__":
    asyncio.run(seed_entities())
