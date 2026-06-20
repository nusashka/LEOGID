from io import BytesIO

import pytest

from src.config import settings


def image_file(name: str = "image.png"):
    return (name, BytesIO(b"\x89PNG\r\n\x1a\nfake-png"), "image/png")


def audio_file(name: str = "audio.mp3"):
    return (name, BytesIO(b"ID3fake-mp3"), "audio/mpeg")


async def login_admin(client, db, email: str = "coverage-admin@example.com"):
    age = await db.seed_age_category(code=900, name="Coverage Admin Age")
    await db.seed_user(
        email=email,
        password="Password123",
        username="coverage-admin",
        age_category_id=age.id,
        role="admin",
        email_verified=True,
    )
    response = await client.post(
        "/user/login/",
        json={"email": email, "password": "Password123"},
        headers={"user-agent": "pytest-admin/coverage"},
    )
    assert response.status_code == 200


async def login_user(client, db, age_category_id: int, email: str = "coverage-user@example.com"):
    await db.seed_user(
        email=email,
        password="Password123",
        username="coverage-user",
        age_category_id=age_category_id,
        role="user",
        email_verified=True,
    )
    response = await client.post(
        "/user/login/",
        json={"email": email, "password": "Password123"},
        headers={"user-agent": "pytest-user/coverage"},
    )
    assert response.status_code == 200


async def create_zoo(client, refs, name: str = "Coverage Zoo"):
    response = await client.post(
        "/zoo/",
        data={
            "name": name,
            "phone_num": "12345678901",
            "contact_info": '{"site":"https://coverage.test"}',
            "description": "Coverage zoo",
            "city_id": str(refs.city_id),
            "street_id": str(refs.street_id),
            "house_id": str(refs.house_id),
            "latitude": "56.4846",
            "longitude": "84.9482",
        },
    )
    assert response.status_code == 200
    return response.json()


async def create_animal(client, refs, zoo_id: int, name: str = "Coverage Lion"):
    response = await client.post(
        "/animals/",
        data={
            "kind_id": str(refs.kind_id),
            "name": name,
            "description_short": "Coverage animal",
            "zoo_id": str(zoo_id),
        },
    )
    assert response.status_code == 200
    return response.json()


async def create_quiz_with_question(client, refs, animal_id: int):
    quiz_response = await client.post(
        "/quiz/",
        data={
            "title": "Coverage Quiz",
            "description": "Coverage quiz",
            "age_category_id": str(refs.age_category_id),
            "animal_id": str(animal_id),
            "is_active": "true",
        },
    )
    assert quiz_response.status_code == 200
    quiz_id = quiz_response.json()["id"]

    question_response = await client.post(
        f"/quiz/{quiz_id}/questions",
        json={
            "text": "Coverage question?",
            "question_type_id": refs.question_type_id,
            "answers": ["Yes", "No"],
            "correct_answers": ["Yes"],
            "explanation": "Because yes",
            "hint": "Pick yes",
            "points": 10,
            "order": 1,
            "is_active": True,
        },
    )
    assert question_response.status_code == 200
    return quiz_response.json(), question_response.json()


EXPECTED_OPENAPI_OPERATIONS = {
    ("POST", "/user/register/"),
    ("GET", "/user/me/"),
    ("POST", "/user/login/"),
    ("POST", "/user/guest"),
    ("GET", "/user/check/"),
    ("POST", "/user/logout/"),
    ("POST", "/user/refresh/"),
    ("PUT", "/user/"),
    ("PUT", "/user/reset_password"),
    ("POST", "/classifiers/{classifier}"),
    ("GET", "/classifiers/{classifier}"),
    ("GET", "/classifiers"),
    ("GET", "/classifiers/{classifier}/{id}"),
    ("PUT", "/classifiers/{classifier}/{id}"),
    ("POST", "/classifiers/{classifier}/{id}"),
    ("DELETE", "/classifiers/{classifier}/list"),
    ("DELETE", "/classifiers/{classifier}/all"),
    ("GET", "/zoo/"),
    ("POST", "/zoo/"),
    ("POST", "/zoo/nearest/"),
    ("POST", "/zoo/set_current/{id}"),
    ("GET", "/zoo/{id}"),
    ("DELETE", "/zoo/{id}"),
    ("PUT", "/zoo/{id}"),
    ("DELETE", "/zoo/list"),
    ("DELETE", "/zoo/all"),
    ("DELETE", "/zoo/{id}/icon"),
    ("GET", "/animals/"),
    ("POST", "/animals/"),
    ("GET", "/animals/search"),
    ("GET", "/animals/{id}"),
    ("PUT", "/animals/{id}"),
    ("DELETE", "/animals/{id}"),
    ("DELETE", "/animals/list"),
    ("DELETE", "/animals/all"),
    ("POST", "/animals/{id}/icon"),
    ("DELETE", "/animals/{id}/icon"),
    ("POST", "/verification/send-code"),
    ("POST", "/verification/verify"),
    ("GET", "/verification/status"),
    ("POST", "/verification/send-reset-code"),
    ("POST", "/verification/verify-reset-code"),
    ("GET", "/favorites/summary"),
    ("POST", "/favorites/animals/{animal_id}"),
    ("DELETE", "/favorites/animals/{animal_id}"),
    ("DELETE", "/favorites/animals/list"),
    ("DELETE", "/favorites/animals/all"),
    ("GET", "/favorites/animals"),
    ("GET", "/favorites/animals/by-zoo"),
    ("POST", "/favorites/zooes/{zoo_id}"),
    ("DELETE", "/favorites/zooes/{zoo_id}"),
    ("DELETE", "/favorites/zooes/list"),
    ("DELETE", "/favorites/zooes/all"),
    ("GET", "/favorites/zooes"),
    ("POST", "/favorites/{animal_id}"),
    ("DELETE", "/favorites/{animal_id}"),
    ("GET", "/favorites/"),
    ("GET", "/photos/"),
    ("POST", "/photos/"),
    ("GET", "/photos/by_obj_and_animal"),
    ("GET", "/photos/{photo_id}"),
    ("PUT", "/photos/{photo_id}"),
    ("DELETE", "/photos/{photo_id}"),
    ("DELETE", "/photos/list"),
    ("DELETE", "/photos/all"),
    ("GET", "/quiz/"),
    ("POST", "/quiz/"),
    ("GET", "/quiz/questions"),
    ("GET", "/quiz/attempts"),
    ("GET", "/quiz/attempts/results"),
    ("GET", "/quiz/{id}"),
    ("PUT", "/quiz/{id}"),
    ("DELETE", "/quiz/{id}"),
    ("DELETE", "/quiz/list"),
    ("DELETE", "/quiz/all"),
    ("POST", "/quiz/{id}/icon"),
    ("DELETE", "/quiz/{id}/icon"),
    ("POST", "/quiz/{quiz_id}/questions"),
    ("DELETE", "/quiz/questions/list"),
    ("DELETE", "/quiz/questions/all"),
    ("GET", "/quiz/questions/{id}"),
    ("PUT", "/quiz/questions/{id}"),
    ("DELETE", "/quiz/questions/{id}"),
    ("POST", "/quiz/start"),
    ("GET", "/quiz/attempt/{attempt_id}/current-question"),
    ("POST", "/quiz/submit"),
    ("GET", "/quiz/attempt/{attempt_id}/results"),
    ("GET", "/audio/"),
    ("POST", "/audio/"),
    ("GET", "/audio/get_suitable_audio"),
    ("GET", "/audio/{id}"),
    ("PUT", "/audio/{id}"),
    ("GET", "/audio/{id}/stream"),
    ("POST", "/audio/{id}/upload"),
    ("DELETE", "/audio/list"),
    ("DELETE", "/audio/all"),
    ("DELETE", "/audio/{id}/file"),
    ("GET", "/description/"),
    ("POST", "/description/"),
    ("GET", "/description/get_suitable_description"),
    ("GET", "/description/{id}"),
    ("PUT", "/description/{id}"),
    ("DELETE", "/description/{id}"),
    ("DELETE", "/description/list"),
    ("DELETE", "/description/all"),
    ("GET", "/characteristics/"),
    ("POST", "/characteristics/"),
    ("PUT", "/characteristics/{id}"),
    ("DELETE", "/characteristics/{id}"),
    ("DELETE", "/characteristics/list"),
    ("DELETE", "/characteristics/all"),
    ("POST", "/characteristics/{id}/icon"),
    ("DELETE", "/characteristics/{id}/icon"),
    ("GET", "/characteristics/animals/{animal_id}"),
    ("POST", "/characteristics/animals/{animal_id}"),
    ("DELETE", "/characteristics/animals/{animal_id}/{characteristic_id}"),
}


@pytest.mark.asyncio
async def test_openapi_operations_are_intentionally_covered(client):
    response = await client.get("/openapi.json", auth=("admin", settings.ADMIN_PASSWORD))
    assert response.status_code == 200

    schema = response.json()
    actual = {
        (method.upper(), path)
        for path, operations in schema["paths"].items()
        for method in operations
    }

    assert actual == EXPECTED_OPENAPI_OPERATIONS


@pytest.mark.asyncio
async def test_classifier_update_and_bulk_delete_routes(client, db):
    await login_admin(client, db)

    first = await client.post("/classifiers/City", json={"code": 201, "name": "City A"})
    second = await client.post("/classifiers/City", json={"code": 202, "name": "City B"})
    third = await client.post("/classifiers/City", json={"code": 203, "name": "City C"})
    assert first.status_code == second.status_code == third.status_code == 200

    update = await client.put(
        f"/classifiers/City/{first.json()['id']}",
        json={"code": 211, "name": "City A Updated", "description": "Updated"},
    )
    assert update.status_code == 200
    assert update.json()["name"] == "City A Updated"

    list_delete = await client.request(
        "DELETE",
        "/classifiers/City/list",
        json=[second.json()["id"], third.json()["id"]],
    )
    assert list_delete.status_code == 200
    assert list_delete.json()["deleted_count"] == 2

    all_delete = await client.delete("/classifiers/City/all")
    assert all_delete.status_code == 200
    assert all_delete.json()["deleted_count"] == 1


@pytest.mark.asyncio
async def test_entity_bulk_delete_routes(client, db):
    refs = await db.seed_refs()
    await login_admin(client, db)

    zoo_a = await create_zoo(client, refs, "Bulk Zoo A")
    zoo_b = await create_zoo(client, refs, "Bulk Zoo B")
    zoo_list_delete = await client.request("DELETE", "/zoo/list", json=[zoo_a["id"]])
    assert zoo_list_delete.status_code == 200
    assert zoo_list_delete.json()["deleted_count"] == 1
    zoo_all_delete = await client.delete("/zoo/all")
    assert zoo_all_delete.status_code == 200
    assert zoo_all_delete.json()["deleted_count"] == 1

    zoo = await create_zoo(client, refs, "Bulk Zoo Animals")
    animal_a = await create_animal(client, refs, zoo["id"], "Bulk Animal A")
    animal_b = await create_animal(client, refs, zoo["id"], "Bulk Animal B")
    animal_list_delete = await client.request("DELETE", "/animals/list", json=[animal_a["id"]])
    assert animal_list_delete.status_code == 200
    assert animal_list_delete.json()["deleted_count"] == 1
    animal_all_delete = await client.delete("/animals/all")
    assert animal_all_delete.status_code == 200
    assert animal_all_delete.json()["deleted_count"] == 1

    zoo = await create_zoo(client, refs, "Bulk Zoo Children")
    animal = await create_animal(client, refs, zoo["id"], "Bulk Child Animal")
    second_age = await db.seed_age_category(code=901, name="Second Age")

    description_a = await client.post(
        "/description/",
        data={
            "animal_id": str(animal["id"]),
            "kind_id": str(refs.kind_id),
            "name": "Description A",
            "age_category_id": str(refs.age_category_id),
            "text": "Description A text",
        },
    )
    description_b = await client.post(
        "/description/",
        data={
            "animal_id": str(animal["id"]),
            "kind_id": str(refs.kind_id),
            "name": "Description B",
            "age_category_id": str(second_age.id),
            "text": "Description B text",
        },
    )
    assert description_a.status_code == description_b.status_code == 200
    description_list_delete = await client.request("DELETE", "/description/list", json=[description_a.json()["id"]])
    assert description_list_delete.status_code == 200
    assert description_list_delete.json()["deleted_count"] == 1
    description_all_delete = await client.delete("/description/all")
    assert description_all_delete.status_code == 200
    assert description_all_delete.json()["deleted_count"] == 1

    audio_a = await client.post(
        "/audio/",
        data={
            "animal_id": str(animal["id"]),
            "name": "Audio A",
            "age_category_id": str(refs.age_category_id),
            "description": "Audio A",
            "order": "0",
        },
    )
    audio_b = await client.post(
        "/audio/",
        data={
            "animal_id": str(animal["id"]),
            "name": "Audio B",
            "age_category_id": str(second_age.id),
            "description": "Audio B",
            "order": "1",
        },
    )
    assert audio_a.status_code == audio_b.status_code == 200
    audio_list_delete = await client.request("DELETE", "/audio/list", json=[audio_a.json()["id"]])
    assert audio_list_delete.status_code == 200
    assert audio_list_delete.json()["deleted_count"] == 1
    audio_all_delete = await client.delete("/audio/all")
    assert audio_all_delete.status_code == 200
    assert audio_all_delete.json()["deleted_count"] == 1

    photo_a = await client.post(
        "/photos/",
        data={"content_type": "animal", "object_id": str(animal["id"]), "description": "Photo A"},
        files={"file": image_file("photo-a.png")},
    )
    photo_b = await client.post(
        "/photos/",
        data={"content_type": "animal", "object_id": str(animal["id"]), "description": "Photo B"},
        files={"file": image_file("photo-b.png")},
    )
    assert photo_a.status_code == photo_b.status_code == 200
    by_object = await client.get(
        "/photos/by_obj_and_animal",
        params={"content_type": "animal", "object_id": animal["id"]},
    )
    assert by_object.status_code == 200
    assert len(by_object.json()) == 2
    photo_list_delete = await client.request("DELETE", "/photos/list", json=[photo_a.json()["id"]])
    assert photo_list_delete.status_code == 200
    assert photo_list_delete.json()["deleted_count"] == 1
    photo_all_delete = await client.delete("/photos/all")
    assert photo_all_delete.status_code == 200
    assert photo_all_delete.json()["deleted_count"] == 1


@pytest.mark.asyncio
async def test_characteristic_routes_and_animal_values(client, db):
    refs = await db.seed_refs()
    await login_admin(client, db)

    zoo = await create_zoo(client, refs, "Characteristic Zoo")
    animal = await create_animal(client, refs, zoo["id"], "Characteristic Animal")

    create = await client.post(
        "/characteristics/",
        data={"name": "Weight", "unit": "kg", "zoo_id": str(zoo["id"])},
        files={"icon": image_file("weight.png")},
    )
    assert create.status_code == 200
    characteristic_id = create.json()["id"]

    list_response = await client.get("/characteristics/", params={"zoo_id": zoo["id"]})
    assert list_response.status_code == 200
    assert list_response.json()[0]["id"] == characteristic_id

    update = await client.put(
        f"/characteristics/{characteristic_id}",
        data={"name": "Body weight", "unit": "kg"},
    )
    assert update.status_code == 200
    assert update.json()["name"] == "Body weight"

    upload_icon = await client.post(
        f"/characteristics/{characteristic_id}/icon",
        files={"icon": image_file("weight-new.png")},
    )
    assert upload_icon.status_code == 200
    assert upload_icon.json()["icon_filepath"].startswith("uploads/characteristic_icons/")
    delete_icon = await client.delete(f"/characteristics/{characteristic_id}/icon")
    assert delete_icon.status_code == 200

    upsert = await client.post(
        f"/characteristics/animals/{animal['id']}",
        json={
            "characteristic_id": characteristic_id,
            "age_category_id": refs.age_category_id,
            "value": "120",
        },
    )
    assert upsert.status_code == 200
    assert upsert.json()["value"] == "120"

    upsert_again = await client.post(
        f"/characteristics/animals/{animal['id']}",
        json={
            "characteristic_id": characteristic_id,
            "age_category_id": refs.age_category_id,
            "value": "125",
        },
    )
    assert upsert_again.status_code == 200
    assert upsert_again.json()["value"] == "125"

    values = await client.get(f"/characteristics/animals/{animal['id']}")
    assert values.status_code == 200
    assert values.json()[0]["value"] == "125"

    delete_value = await client.delete(
        f"/characteristics/animals/{animal['id']}/{characteristic_id}",
        params={"age_category_id": refs.age_category_id},
    )
    assert delete_value.status_code == 200

    list_delete_target = await client.post("/characteristics/", data={"name": "Height", "unit": "cm"})
    all_delete_target = await client.post("/characteristics/", data={"name": "Speed", "unit": "km/h"})
    assert list_delete_target.status_code == all_delete_target.status_code == 200
    list_delete = await client.request("DELETE", "/characteristics/list", json=[list_delete_target.json()["id"]])
    assert list_delete.status_code == 200
    assert list_delete.json()["deleted_count"] == 1
    all_delete = await client.delete("/characteristics/all")
    assert all_delete.status_code == 200
    assert all_delete.json()["deleted_count"] == 2


@pytest.mark.asyncio
async def test_favorites_aliases_and_bulk_delete_routes(client, db):
    refs = await db.seed_refs()
    await login_admin(client, db)
    zoo = await create_zoo(client, refs, "Favorite Zoo")
    animal_a = await create_animal(client, refs, zoo["id"], "Favorite Animal A")
    animal_b = await create_animal(client, refs, zoo["id"], "Favorite Animal B")

    await login_user(client, db, refs.age_category_id)

    add_animal_a = await client.post(f"/favorites/animals/{animal_a['id']}")
    add_animal_b = await client.post(f"/favorites/animals/{animal_b['id']}")
    assert add_animal_a.status_code == add_animal_b.status_code == 200

    remove_animals = await client.request(
        "DELETE",
        "/favorites/animals/list",
        json=[animal_a["id"]],
    )
    assert remove_animals.status_code == 200
    animals_after_list_delete = await client.get("/favorites/animals")
    assert animals_after_list_delete.status_code == 200
    assert [a["id"] for a in animals_after_list_delete.json()["favorites"]] == [animal_b["id"]]

    remove_all_animals = await client.delete("/favorites/animals/all")
    assert remove_all_animals.status_code == 200
    animals_after_all_delete = await client.get("/favorites/animals")
    assert animals_after_all_delete.status_code == 200
    assert animals_after_all_delete.json()["favorites"] == []

    add_zoo = await client.post(f"/favorites/zooes/{zoo['id']}")
    assert add_zoo.status_code == 200
    remove_zoo_list = await client.request("DELETE", "/favorites/zooes/list", json=[zoo["id"]])
    assert remove_zoo_list.status_code == 200

    add_zoo_again = await client.post(f"/favorites/zooes/{zoo['id']}")
    assert add_zoo_again.status_code == 200
    remove_all_zooes = await client.delete("/favorites/zooes/all")
    assert remove_all_zooes.status_code == 200
    zooes_after_all_delete = await client.get("/favorites/zooes")
    assert zooes_after_all_delete.status_code == 200
    assert zooes_after_all_delete.json()["favorites"] == []

    missing_animal = await client.delete(f"/favorites/animals/{animal_a['id']}")
    missing_zoo = await client.delete(f"/favorites/zooes/{zoo['id']}")
    assert missing_animal.status_code == 404
    assert missing_zoo.status_code == 404


@pytest.mark.asyncio
async def test_quiz_bulk_routes_and_all_results(client, db):
    refs = await db.seed_refs()
    await login_admin(client, db)
    zoo = await create_zoo(client, refs, "Quiz Coverage Zoo")
    animal = await create_animal(client, refs, zoo["id"], "Quiz Coverage Animal")
    quiz, question = await create_quiz_with_question(client, refs, animal["id"])

    second_question = await client.post(
        f"/quiz/{quiz['id']}/questions",
        json={
            "text": "Second coverage question?",
            "question_type_id": refs.question_type_id,
            "answers": ["A", "B"],
            "correct_answers": ["A"],
            "points": 5,
            "order": 2,
            "is_active": True,
        },
    )
    assert second_question.status_code == 200

    question_list_delete = await client.request("DELETE", "/quiz/questions/list", json=[second_question.json()["id"]])
    assert question_list_delete.status_code == 200
    assert question_list_delete.json()["deleted_count"] == 1

    await login_user(client, db, refs.age_category_id)
    start = await client.post("/quiz/start", json={"quiz_id": quiz["id"]})
    assert start.status_code == 200
    attempt_id = start.json()["attempt_id"]

    submit = await client.post(
        "/quiz/submit",
        json={
            "attempt_id": attempt_id,
            "question_id": question["id"],
            "user_answers": ["Yes"],
        },
    )
    assert submit.status_code == 200
    assert submit.json()["is_completed"] is True

    all_results = await client.get("/quiz/attempts/results")
    assert all_results.status_code == 200
    assert all_results.json()[0]["attempt_id"] == attempt_id

    await client.post(
        "/user/login/",
        json={"email": "coverage-admin@example.com", "password": "Password123"},
        headers={"user-agent": "pytest-admin/coverage"},
    )

    new_question = await client.post(
        f"/quiz/{quiz['id']}/questions",
        json={
            "text": "Question for delete all?",
            "question_type_id": refs.question_type_id,
            "answers": ["A", "B"],
            "correct_answers": ["A"],
            "points": 5,
            "order": 3,
            "is_active": True,
        },
    )
    assert new_question.status_code == 200

    questions_all_delete = await client.delete("/quiz/questions/all")
    assert questions_all_delete.status_code == 200
    assert questions_all_delete.json()["deleted_count"] == 2

    list_delete_age = await db.seed_age_category(code=902, name="Quiz List Delete Age")
    quiz_list_target = await client.post(
        "/quiz/",
        data={
            "title": "Quiz List Delete",
            "description": "Coverage quiz",
            "age_category_id": str(list_delete_age.id),
            "animal_id": str(animal["id"]),
            "is_active": "true",
        },
    )
    assert quiz_list_target.status_code == 200
    quiz_list_delete = await client.request("DELETE", "/quiz/list", json=[quiz_list_target.json()["id"]])
    assert quiz_list_delete.status_code == 200
    assert quiz_list_delete.json()["deleted_count"] == 1

    all_delete_age = await db.seed_age_category(code=903, name="Quiz All Delete Age")
    quiz_all_target = await client.post(
        "/quiz/",
        data={
            "title": "Quiz All Delete",
            "description": "Coverage quiz",
            "age_category_id": str(all_delete_age.id),
            "animal_id": str(animal["id"]),
            "is_active": "true",
        },
    )
    assert quiz_all_target.status_code == 200
    quiz_all_delete = await client.delete("/quiz/all")
    assert quiz_all_delete.status_code == 200
    assert quiz_all_delete.json()["deleted_count"] == 2
