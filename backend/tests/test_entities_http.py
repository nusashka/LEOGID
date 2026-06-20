from io import BytesIO

import pytest

from src.classifiers.models import City
from src.zoo.model import Zoo


def image_file(name: str = "image.png"):
    return (name, BytesIO(b"\x89PNG\r\n\x1a\nfake-png"), "image/png")


def audio_file(name: str = "audio.mp3"):
    return (name, BytesIO(b"ID3fake-mp3"), "audio/mpeg")


def uploads_path(*parts: str) -> str:
    return "/uploads/" + "/".join(parts)


async def login_admin(client, db):
    age = await db.seed_age_category(code=100, name="Admin Age")
    await db.seed_user(
        email="admin@example.com",
        password="Password123",
        username="admin",
        age_category_id=age.id,
        role="admin",
        email_verified=True,
    )
    response = await client.post(
        "/user/login/",
        json={"email": "admin@example.com", "password": "Password123"},
        headers={"user-agent": "pytest-admin/1.0"},
    )
    assert response.status_code == 200


async def login_user(client, db):
    age = await db.seed_age_category(code=200, name="User Age")
    user = await db.seed_user(
        email="user@example.com",
        password="Password123",
        username="user",
        age_category_id=age.id,
        role="user",
        email_verified=True,
    )
    response = await client.post(
        "/user/login/",
        json={"email": "user@example.com", "password": "Password123"},
        headers={"user-agent": "pytest-user/1.0"},
    )
    assert response.status_code == 200
    return user


@pytest.mark.asyncio
async def test_classifiers_crud_over_http(client, db):
    await login_admin(client, db)

    list_response = await client.get("/classifiers")
    assert list_response.status_code == 200

    create_response = await client.post(
        "/classifiers/City",
        json={"code": 101, "name": "Tomsk", "description": "Tomsk"},
    )
    assert create_response.status_code == 200
    city_id = create_response.json()["id"]

    get_all_response = await client.get("/classifiers/City")
    assert get_all_response.status_code == 200
    assert len(get_all_response.json()) == 1

    get_one_response = await client.get(f"/classifiers/City/{city_id}")
    assert get_one_response.status_code == 200
    assert get_one_response.json()["code"] == 101

    update_response = await client.put(
        f"/classifiers/City/{city_id}",
        json={"name": "Tomsk Updated"},
    )
    assert update_response.status_code == 422

    delete_response = await client.post(f"/classifiers/City/{city_id}")
    assert delete_response.status_code == 200


@pytest.mark.asyncio
async def test_zoo_endpoints_over_http(client, db):
    refs = await db.seed_refs()
    await login_admin(client, db)

    create_response = await client.post(
        "/zoo/",
        data={
            "name": "Leogid Zoo",
            "phone_num": "12345678901",
            "contact_info": '{"vk":"https://vk.com/zoo"}',
            "description": "Main zoo",
            "city_id": str(refs.city_id),
            "street_id": str(refs.street_id),
            "house_id": str(refs.house_id),
            "latitude": "56.4846",
            "longitude": "84.9482",
        },
    )
    assert create_response.status_code == 200
    zoo_id = create_response.json()["id"]

    list_response = await client.get("/zoo/")
    assert list_response.status_code == 200
    assert len(list_response.json()) == 1

    by_id_response = await client.get(f"/zoo/{zoo_id}")
    assert by_id_response.status_code == 200
    assert by_id_response.json()["name"] == "Leogid Zoo"

    update_response = await client.put(
        f"/zoo/{zoo_id}",
        data={"name": "Updated Zoo", "phone_num": "10987654321"},
    )
    assert update_response.status_code == 200
    assert update_response.json()["name"] == "Updated Zoo"

    upload_icon_response = await client.put(
        f"/zoo/{zoo_id}",
        files={"icon": image_file("zoo.png")},
    )
    assert upload_icon_response.status_code == 200
    assert upload_icon_response.json()["icon_filepath"].startswith("uploads/zoo_icons/")

    delete_icon_response = await client.delete(f"/zoo/{zoo_id}/icon")
    assert delete_icon_response.status_code == 200

    delete_response = await client.delete(f"/zoo/{zoo_id}")
    assert delete_response.status_code == 200


@pytest.mark.asyncio
async def test_nearest_zoo_returns_closest_zoo_over_http(client, db):
    refs = await db.seed_refs()
    await db.add(
        Zoo,
        name="Near Zoo",
        phone_num="12345678901",
        city_id=refs.city_id,
        street_id=refs.street_id,
        house_id=refs.house_id,
        latitude=56.4846,
        longitude=84.9482,
    )
    await db.add(
        Zoo,
        name="Far Zoo",
        phone_num="12345678902",
        city_id=refs.city_id,
        street_id=refs.street_id,
        house_id=refs.house_id,
        latitude=55.7558,
        longitude=37.6173,
    )
    await login_user(client, db)

    response = await client.post(
        "/zoo/nearest/",
        json={"latitude": 56.4977, "longitude": 84.9744},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["zoo"]["name"] == "Near Zoo"
    assert body["distance_km"] < 3


@pytest.mark.asyncio
async def test_nearest_zoo_returns_404_when_no_zoos(client, db):
    await login_user(client, db)

    response = await client.post(
        "/zoo/nearest/",
        json={"latitude": 56.4977, "longitude": 84.9744},
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Зоопарки не найдены"


@pytest.mark.asyncio
async def test_nearest_zoo_validates_location(client, db):
    await login_user(client, db)

    response = await client.post(
        "/zoo/nearest/",
        json={"latitude": 91, "longitude": 84.9744},
    )

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_set_current_zoo_for_user_and_guest_over_http(client, db):
    refs = await db.seed_refs()
    zoo = await db.add(
        Zoo,
        name="Current Zoo",
        phone_num="12345678901",
        city_id=refs.city_id,
        street_id=refs.street_id,
        house_id=refs.house_id,
        latitude=56.4846,
        longitude=84.9482,
    )

    user = await login_user(client, db)
    user_response = await client.post(f"/zoo/set_current/{zoo.id}")
    assert user_response.status_code == 200
    assert user_response.json()["current_zoo_id"] == zoo.id

    me_response = await client.get("/user/me/")
    assert me_response.status_code == 200
    assert me_response.json()["current_zoo_id"] == zoo.id

    logout_response = await client.post("/user/logout/")
    assert logout_response.status_code == 200

    guest_response = await client.post("/user/guest", params={"age_category_id": refs.age_category_id})
    assert guest_response.status_code == 200

    guest_current_response = await client.post(f"/zoo/set_current/{zoo.id}")
    assert guest_current_response.status_code == 200
    assert guest_current_response.json()["current_zoo_id"] == zoo.id
    assert "guest_token" in guest_current_response.json()


@pytest.mark.asyncio
async def test_animal_description_audio_photo_and_favorites_over_http(client, db):
    refs = await db.seed_refs()
    await login_admin(client, db)

    zoo_response = await client.post(
        "/zoo/",
        data={
            "name": "Animals Zoo",
            "phone_num": "12345678901",
            "contact_info": '{"site":"https://zoo.test"}',
            "description": "Zoo for animals",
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
            "name": "Leo",
            "description_short": "Big cat",
            "zoo_id": str(zoo_id),
        },
    )
    assert animal_response.status_code == 200
    animal_id = animal_response.json()["id"]

    animals_response = await client.get("/animals/")
    assert animals_response.status_code == 200
    assert len(animals_response.json()) == 1

    search_response = await client.get("/animals/search", params={"query": "Le", "limit": 5})
    assert search_response.status_code == 200
    assert search_response.json()[0]["id"] == animal_id

    animal_by_id_response = await client.get(f"/animals/{animal_id}")
    assert animal_by_id_response.status_code == 200

    animal_update_response = await client.put(
        f"/animals/{animal_id}",
        data={"name": "Leo Updated"},
    )
    assert animal_update_response.status_code == 200
    assert animal_update_response.json()["name"] == "Leo Updated"

    animal_icon_response = await client.post(
        f"/animals/{animal_id}/icon",
        files={"icon": image_file("animal.png")},
    )
    assert animal_icon_response.status_code == 200
    assert animal_icon_response.json()["icon_filepath"].startswith("uploads/animal_icons/")

    animal_delete_icon_response = await client.delete(f"/animals/{animal_id}/icon")
    assert animal_delete_icon_response.status_code == 200

    description_create_response = await client.post(
        "/description/",
        data={
            "animal_id": str(animal_id),
            "kind_id": str(refs.kind_id),
            "name": "Adult description",
            "age_category_id": str(refs.age_category_id),
            "text": "Long description for adult visitors.",
        },
    )
    assert description_create_response.status_code == 200

    descriptions_response = await client.get("/description/")
    assert descriptions_response.status_code == 200
    assert len(descriptions_response.json()) == 1
    description_id = descriptions_response.json()[0]["id"]

    suitable_description_response = await client.get(
        "/description/get_suitable_description",
        params={"animal_id": animal_id},
    )
    assert suitable_description_response.status_code == 200
    assert suitable_description_response.json()["id"] == description_id

    description_by_id_response = await client.get(f"/description/{description_id}")
    assert description_by_id_response.status_code == 200

    description_update_response = await client.put(
        f"/description/{description_id}",
        data={"text": "Updated description"},
    )
    assert description_update_response.status_code == 200
    assert description_update_response.json()["text"] == "Updated description"

    audio_create_response = await client.post(
        "/audio/",
        data={
            "animal_id": str(animal_id),
            "name": "Leo audio",
            "age_category_id": str(refs.age_category_id),
            "description": "Audio",
            "order": "0",
        },
    )
    assert audio_create_response.status_code == 200

    audios_response = await client.get("/audio/")
    assert audios_response.status_code == 200
    assert len(audios_response.json()) == 1
    audio_id = audios_response.json()[0]["id"]

    suitable_audio_response = await client.get(
        "/audio/get_suitable_audio",
        params={"animal_id": animal_id},
    )
    assert suitable_audio_response.status_code == 200
    assert suitable_audio_response.json()["id"] == audio_id

    audio_by_id_response = await client.get(f"/audio/{audio_id}")
    assert audio_by_id_response.status_code == 200

    audio_update_response = await client.put(
        f"/audio/{audio_id}",
        data={"name": "Leo audio updated"},
    )
    assert audio_update_response.status_code == 200
    assert audio_update_response.json()["name"] == "Leo audio updated"

    audio_upload_response = await client.post(
        f"/audio/{audio_id}/upload",
        files={"audio_file": audio_file()},
    )
    assert audio_upload_response.status_code == 200
    audio_filepath = audio_upload_response.json()["audio_filepath"]
    assert audio_filepath.startswith("uploads/audio/audio_")
    assert audio_filepath.endswith(".mp3")

    stream_audio_response = await client.get(f"/audio/{audio_id}/stream")
    assert stream_audio_response.status_code == 200

    uploaded_audio_response = await client.get(f"/audio/{audio_id}")
    assert uploaded_audio_response.json()["audio_filepath"] == audio_filepath

    photo_create_response = await client.post(
        "/photos/",
        data={
            "content_type": "animal",
            "object_id": str(animal_id),
            "description": "Animal photo",
        },
        files={"file": image_file("photo.png")},
    )
    assert photo_create_response.status_code == 200
    assert photo_create_response.json()["file_path"].startswith("uploads/photos/animal/")
    photo_id = photo_create_response.json()["id"]

    photo_list_response = await client.get(
        "/photos/",
        params={"content_type": "animal", "object_id": animal_id},
    )
    assert photo_list_response.status_code == 200
    assert len(photo_list_response.json()) == 1

    photo_by_id_response = await client.get(f"/photos/{photo_id}")
    assert photo_by_id_response.status_code == 200

    static_photo_response = await client.get(
        f"/{photo_create_response.json()['file_path']}"
    )
    assert static_photo_response.status_code == 200

    photo_update_response = await client.put(
        f"/photos/{photo_id}",
        data={"description": "Updated photo"},
    )
    assert photo_update_response.status_code == 200
    assert photo_update_response.json()["description"] == "Updated photo"

    user = await login_user(client, db)
    add_favorite_zoo_response = await client.post(f"/favorites/zooes/{zoo_id}")
    assert add_favorite_zoo_response.status_code == 200

    duplicate_favorite_zoo_response = await client.post(f"/favorites/zooes/{zoo_id}")
    assert duplicate_favorite_zoo_response.status_code == 409

    favorite_zooes_response = await client.get("/favorites/zooes")
    assert favorite_zooes_response.status_code == 200
    assert favorite_zooes_response.json()["favorites"][0]["id"] == zoo_id

    add_favorite_response = await client.post(f"/favorites/{animal_id}")
    assert add_favorite_response.status_code == 200

    favorites_response = await client.get("/favorites/")
    assert favorites_response.status_code == 200
    assert favorites_response.json()["favorites"][0]["id"] == animal_id

    favorite_animals_response = await client.get("/favorites/animals")
    assert favorite_animals_response.status_code == 200
    assert favorite_animals_response.json()["favorites"][0]["id"] == animal_id

    favorite_animals_by_zoo_response = await client.get("/favorites/animals/by-zoo")
    assert favorite_animals_by_zoo_response.status_code == 200
    grouped_favorites = favorite_animals_by_zoo_response.json()["favorites"]
    assert grouped_favorites[0]["zoo"]["id"] == zoo_id
    assert grouped_favorites[0]["animals"][0]["id"] == animal_id

    favorite_summary_response = await client.get("/favorites/summary")
    assert favorite_summary_response.status_code == 200
    assert favorite_summary_response.json()["zooes"][0]["id"] == zoo_id
    assert favorite_summary_response.json()["animals_by_zoo"][0]["animals"][0]["id"] == animal_id

    remove_favorite_zoo_response = await client.delete(f"/favorites/zooes/{zoo_id}")
    assert remove_favorite_zoo_response.status_code == 200

    remove_favorite_response = await client.delete(f"/favorites/{animal_id}")
    assert remove_favorite_response.status_code == 200

    await client.post(
        "/user/login/",
        json={"email": "admin@example.com", "password": "Password123"},
        headers={"user-agent": "pytest-admin/1.0"},
    )

    photo_delete_response = await client.delete(f"/photos/{photo_id}")
    assert photo_delete_response.status_code == 200

    description_delete_response = await client.delete(f"/description/{description_id}")
    assert description_delete_response.status_code == 200

    audio_delete_response = await client.delete(f"/audio/{audio_id}/file")
    assert audio_delete_response.status_code == 200

    animal_delete_response = await client.delete(f"/animals/{animal_id}")
    assert animal_delete_response.status_code == 200
