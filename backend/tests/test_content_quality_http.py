import wave

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient


REPORT_PATH = "/admin/content-quality"


@pytest.fixture
async def quality_client():
    from src.content_quality.router import router

    app = FastAPI()
    app.include_router(router)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="https://testserver") as client:
        yield client


def bearer(user):
    from src.user.auth import create_token

    return {"Authorization": f"Bearer {create_token({'sub': str(user.id)})}"}


async def seed_account(db, role, age_category_id):
    return await db.seed_user(
        email=f"coverage-{role}@example.com",
        password="Password123",
        username=f"coverage-{role}",
        age_category_id=age_category_id,
        email_verified=True,
        role=role,
    )


async def test_content_quality_requires_admin(quality_client, db):
    from src.user.auth import create_token

    assert (await quality_client.get(REPORT_PATH)).status_code == 401
    guest_token = create_token({"sub": "guest", "is_guest": True})
    guest = await quality_client.get(REPORT_PATH, headers={"Authorization": f"Bearer {guest_token}"})
    assert guest.status_code == 403

    age = await db.seed_age_category()
    user = await seed_account(db, "user", age.id)
    assert (await quality_client.get(REPORT_PATH, headers=bearer(user))).status_code == 403
    admin = await seed_account(db, "admin", age.id)
    empty = await quality_client.get(REPORT_PATH, headers=bearer(admin))
    assert empty.status_code == 200
    assert empty.json()["rows"] == []
    for key in ("zoo_id", "age_category_id"):
        invalid = await quality_client.get(REPORT_PATH, headers=bearer(admin), params={key: 0})
        assert invalid.status_code == 422


async def test_content_quality_counts_content_for_the_selected_age(quality_client, db):
    from src.animal.model import Animal
    from src.audio.model import Audio
    from src.config import settings
    from src.description.model import Description
    from src.quiz.models import Question, Quiz
    from src.zoo.model import Zoo

    refs = await db.seed_refs()
    older = refs.age_category_id
    younger = (await db.seed_age_category(code=2, name="Young")).id
    admin = await seed_account(db, "admin", older)

    async def add_zoo(name):
        return await db.add(
            Zoo,
            name=name,
            phone_num="12345678901",
            city_id=refs.city_id,
            street_id=refs.street_id,
            house_id=refs.house_id,
            latitude=56.48,
            longitude=84.94,
        )

    zoo = await add_zoo("First zoo")
    other_zoo = await add_zoo("Second zoo")
    atlas = await db.add(Animal, name="Atlas", zoo_id=zoo.id, kind_id=refs.kind_id)
    leo = await db.add(Animal, name="Leo", zoo_id=zoo.id, kind_id=refs.kind_id)
    other = await db.add(Animal, name="Other", zoo_id=other_zoo.id, kind_id=refs.kind_id)

    async def add_quiz(animal, age, active_count, inactive_count=0, active=True):
        quiz = await db.add(
            Quiz,
            title="Test quiz",
            animal_id=animal.id,
            age_category_id=age,
            is_active=active,
            total_questions=99,
        )
        for order in range(active_count + inactive_count):
            await db.add(
                Question,
                quiz_id=quiz.id,
                text="Not in the coverage response",
                answers=["Yes", "No"],
                correct_answers=["Yes"],
                question_type_id=refs.question_type_id,
                order=order,
                is_active=order < active_count,
            )
        return quiz.id

    ready_quiz = await add_quiz(atlas, older, 5, inactive_count=1)
    inactive_quiz = await add_quiz(atlas, younger, 5, active=False)
    short_quiz = await add_quiz(leo, younger, 4, inactive_count=1)
    empty_quiz = await add_quiz(leo, older, 0, inactive_count=1)

    async def add_description(age, text, animal=None):
        return (await db.add(
            Description,
            animal_id=animal.id if animal else None,
            kind_id=refs.kind_id,
            age_category_id=age,
            name="Test description",
            text=text,
        )).id

    kind_description = await add_description(younger, "Species text")
    exact_description = await add_description(younger, "Individual text", atlas)
    await add_description(younger, " \t\u00a0 ", leo)
    await add_description(older, "Another animal's description", atlas)
    blank_description = await add_description(older, " \t\n ", leo)

    audio_root = settings.AUDIO_FILES_PATH
    with wave.open(str(audio_root / "playable.wav"), "wb") as audio:
        audio.setparams((1, 2, 8000, 0, "NONE", "not compressed"))
        audio.writeframes(b"\0\0" * 800)
    (audio_root / "empty.wav").touch()

    async def add_audio(animal, age, filename):
        return (await db.add(
            Audio,
            animal_id=animal.id,
            name="Test audio",
            age_category_id=age,
            audio_filepath=filename,
        )).id

    playable_audio = await add_audio(atlas, younger, "playable.wav")
    relative_audio = await add_audio(leo, younger, f"uploads/{settings.AUDIO_FILES_DIR}/playable.wav")
    missing_file = await add_audio(atlas, older, "deleted.wav")
    metadata_only = await add_audio(leo, older, None)
    empty_file = await add_audio(other, younger, "empty.wav")
    audio_without_description = await add_audio(other, older, f"/uploads/{settings.AUDIO_FILES_DIR}/playable.wav")

    async def report(**filters):
        response = await quality_client.get(REPORT_PATH, headers=bearer(admin), params=filters)
        assert response.status_code == 200, response.text
        data = response.json()
        rows = {(row["animal_id"], row["age_category_id"]): row for row in data["rows"]}
        assert len(rows) == len(data["rows"])
        return data, rows

    data, rows = await report()
    assert data["zoos"] == [{"id": zoo.id, "name": zoo.name}, {"id": other_zoo.id, "name": other_zoo.name}]
    assert data["age_categories"] == [
        {"id": younger, "code": "2", "name": "Young"}, {"id": older, "code": "700", "name": "Adult"}
    ]
    assert rows.keys() == {(animal.id, age) for animal in (atlas, leo, other) for age in (younger, older)}

    assert rows[atlas.id, younger] == {
        "animal_id": atlas.id,
        "animal_name": atlas.name,
        "kind_id": refs.kind_id,
        "zoo_id": zoo.id,
        "age_category_id": younger,
        "quiz_id": inactive_quiz,
        "quiz_is_active": False,
        "question_status": "none",
        "active_questions": 0,
        "description_id": exact_description,
        "description_source": "animal",
        "has_description": True,
        "audio_id": playable_audio,
        "has_playable_audio": True,
    }
    ready = rows[atlas.id, older]
    assert (ready["quiz_id"], ready["question_status"], ready["active_questions"]) == (ready_quiz, "ready", 5)
    assert (ready["audio_id"], ready["has_playable_audio"]) == (missing_file, False)

    short = rows[leo.id, younger]
    assert (short["quiz_id"], short["question_status"], short["active_questions"]) == (short_quiz, "insufficient", 4)
    assert (short["has_description"], short["description_source"], short["description_id"]) == (True, "kind", kind_description)
    assert (short["audio_id"], short["has_playable_audio"]) == (relative_audio, True)

    missing = rows[leo.id, older]
    assert (missing["quiz_id"], missing["question_status"], missing["active_questions"]) == (empty_quiz, "none", 0)
    assert (missing["has_description"], missing["description_source"], missing["description_id"]) == (False, "animal", blank_description)
    assert (missing["audio_id"], missing["has_playable_audio"]) == (metadata_only, False)
    assert rows[other.id, older]["quiz_id"] is None
    assert rows[other.id, older]["has_description"] is False
    assert rows[other.id, older]["description_id"] is None
    assert (rows[other.id, older]["audio_id"], rows[other.id, older]["has_playable_audio"]) == (audio_without_description, True)
    assert (rows[other.id, younger]["audio_id"], rows[other.id, younger]["has_playable_audio"]) == (empty_file, False)

    assert (await report(zoo_id=zoo.id))[1].keys() == {key for key, row in rows.items() if row["zoo_id"] == zoo.id}
    assert (await report(age_category_id=younger))[1].keys() == {key for key in rows if key[1] == younger}
    assert (await report(zoo_id=other_zoo.id, age_category_id=younger))[1].keys() == {(other.id, younger)}
    assert (await report(zoo_id=other_zoo.id + 100))[1] == {}
