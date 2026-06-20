from io import BytesIO

import pytest


def image_file(name: str = "quiz.png"):
    return (name, BytesIO(b"\x89PNG\r\n\x1a\nquiz"), "image/png")


async def login_admin(client, db):
    age = await db.seed_age_category(code=300, name="Quiz Admin Age")
    await db.seed_user(
        email="quiz-admin@example.com",
        password="Password123",
        username="quiz-admin",
        age_category_id=age.id,
        role="admin",
        email_verified=True,
    )
    response = await client.post(
        "/user/login/",
        json={"email": "quiz-admin@example.com", "password": "Password123"},
        headers={"user-agent": "pytest-admin/1.0"},
    )
    assert response.status_code == 200


async def login_user(client, db, age_category_id: int):
    await db.seed_user(
        email="quiz-user@example.com",
        password="Password123",
        username="quiz-user",
        age_category_id=age_category_id,
        role="user",
        email_verified=True,
    )
    response = await client.post(
        "/user/login/",
        json={"email": "quiz-user@example.com", "password": "Password123"},
        headers={"user-agent": "pytest-user/1.0"},
    )
    assert response.status_code == 200


@pytest.mark.asyncio
async def test_quiz_endpoints_over_http(client, db):
    refs = await db.seed_refs()
    await login_admin(client, db)

    zoo_response = await client.post(
        "/zoo/",
        data={
            "name": "Quiz Zoo",
            "phone_num": "12345678901",
            "contact_info": '{"site":"https://quiz-zoo.test"}',
            "description": "Quiz zoo",
            "city_id": str(refs.city_id),
            "street_id": str(refs.street_id),
            "house_id": str(refs.house_id),
            "latitude": "56.4846",
            "longitude": "84.9482",
        },
    )
    assert zoo_response.status_code == 200
    zoo_id = zoo_response.json()["id"]

    animal_response = await client.post(
        "/animals/",
        data={
            "kind_id": str(refs.kind_id),
            "name": "Quiz Lion",
            "description_short": "Quiz animal",
            "zoo_id": str(zoo_id),
        },
    )
    assert animal_response.status_code == 200
    animal_id = animal_response.json()["id"]

    create_quiz_response = await client.post(
        "/quiz/",
        data={
            "title": "Lion Quiz",
            "description": "Quiz description",
            "age_category_id": str(refs.age_category_id),
            "animal_id": str(animal_id),
            "is_active": "true",
        },
    )
    assert create_quiz_response.status_code == 200
    quiz_id = create_quiz_response.json()["id"]

    list_quizzes_response = await client.get("/quiz/")
    assert list_quizzes_response.status_code == 200
    assert len(list_quizzes_response.json()) == 1

    quiz_by_id_response = await client.get(f"/quiz/{quiz_id}")
    assert quiz_by_id_response.status_code == 200

    update_quiz_response = await client.put(
        f"/quiz/{quiz_id}",
        data={"title": "Lion Quiz Updated"},
    )
    assert update_quiz_response.status_code == 200
    assert update_quiz_response.json()["title"] == "Lion Quiz Updated"

    upload_icon_response = await client.post(
        f"/quiz/{quiz_id}/icon",
        files={"icon": image_file()},
    )
    assert upload_icon_response.status_code == 200
    assert upload_icon_response.json()["icon_filepath"].startswith("uploads/quiz_icons/")

    delete_icon_response = await client.delete(f"/quiz/{quiz_id}/icon")
    assert delete_icon_response.status_code == 200

    create_question_response = await client.post(
        f"/quiz/{quiz_id}/questions",
        json={
            "text": "What is this animal?",
            "question_type_id": refs.question_type_id,
            "answers": ["Lion", "Tiger"],
            "correct_answers": ["Lion"],
            "explanation": "It is a lion",
            "hint": "King of beasts",
            "points": 10,
            "order": 1,
            "is_active": True,
        },
    )
    assert create_question_response.status_code == 200
    question_id = create_question_response.json()["id"]

    questions_response = await client.get("/quiz/questions", params={"quiz_id": quiz_id})
    assert questions_response.status_code == 200
    assert len(questions_response.json()) == 1

    question_by_id_response = await client.get(f"/quiz/questions/{question_id}")
    assert question_by_id_response.status_code == 200

    question_update_response = await client.put(
        f"/quiz/questions/{question_id}",
        json={"text": "Updated question text"},
    )
    assert question_update_response.status_code == 200
    assert question_update_response.json()["text"] == "Updated question text"

    await login_user(client, db, refs.age_category_id)

    start_response = await client.post("/quiz/start", json={"quiz_id": quiz_id})
    assert start_response.status_code == 200
    attempt_id = start_response.json()["attempt_id"]

    current_question_response = await client.get(f"/quiz/attempt/{attempt_id}/current-question")
    assert current_question_response.status_code == 200
    assert current_question_response.json()["id"] == question_id

    submit_response = await client.post(
        "/quiz/submit",
        json={
            "attempt_id": attempt_id,
            "question_id": question_id,
            "user_answers": ["Lion"],
        },
    )
    assert submit_response.status_code == 200
    assert submit_response.json()["is_correct"] is True

    results_response = await client.get(f"/quiz/attempt/{attempt_id}/results")
    assert results_response.status_code == 200
    assert results_response.json()["attempt_id"] == attempt_id

    attempts_response = await client.get("/quiz/attempts")
    assert attempts_response.status_code == 200
    assert len(attempts_response.json()) == 1

    await client.post(
        "/user/login/",
        json={"email": "quiz-admin@example.com", "password": "Password123"},
        headers={"user-agent": "pytest-admin/1.0"},
    )

    delete_question_response = await client.delete(f"/quiz/questions/{question_id}")
    assert delete_question_response.status_code == 200

    delete_quiz_response = await client.delete(f"/quiz/{quiz_id}")
    assert delete_quiz_response.status_code == 200
