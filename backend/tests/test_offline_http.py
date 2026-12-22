import wave

from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient


async def test_offline_manifest_uses_order_age_and_existing_media(db):
    from src.animal.model import Animal
    from src.audio.model import Audio
    from src.config import settings
    from src.description.model import Description
    from src.offline.router import router
    from src.user.auth import create_token
    from src.zoo.model import Zoo

    refs = await db.seed_refs()
    other_age = await db.seed_age_category(name="Other age")
    visitor = await db.seed_user(
        email="offline@example.com", username="offline", password="Practice123",
        age_category_id=refs.age_category_id, email_verified=True,
    )
    fields = dict(phone_num="123", city_id=refs.city_id, street_id=refs.street_id,
                  house_id=refs.house_id, latitude=1.0, longitude=2.0)
    zoo = await db.add(Zoo, name="Offline zoo", **fields)
    other = await db.add(Zoo, name="Other zoo", **fields)
    cat = await db.add(Animal, kind_id=refs.kind_id, zoo_id=zoo.id, name="Cat")
    tiger = await db.add(Animal, kind_id=refs.kind_id, zoo_id=zoo.id, name="Tiger")
    outsider = await db.add(Animal, kind_id=refs.kind_id, zoo_id=other.id, name="Other")
    await db.add(Description, animal_id=None, kind_id=refs.kind_id,
                 age_category_id=refs.age_category_id, name="Species", text="Species material.")
    await db.add(Description, animal_id=tiger.id, kind_id=refs.kind_id,
                 age_category_id=refs.age_category_id, name="Tiger", text="Individual material.")
    await db.add(Description, animal_id=cat.id, kind_id=refs.kind_id,
                 age_category_id=other_age.id, name="Other age", text="Different age material.")
    filename = "offline-test.wav"
    audio_path = settings.AUDIO_FILES_PATH / filename
    with wave.open(str(audio_path), "wb") as audio:
        audio.setparams((1, 2, 8000, 0, "NONE", "not compressed"))
        audio.writeframes(b"\x00\x00" * 800)
    await db.add(Audio, animal_id=tiger.id, age_category_id=refs.age_category_id,
                 name="Tiger recording", audio_filepath=f"/uploads/{settings.AUDIO_FILES_DIR}/{filename}")
    await db.add(Audio, animal_id=cat.id, age_category_id=refs.age_category_id,
                 name="Cat recording", audio_filepath="missing.wav")

    app = FastAPI()
    app.include_router(router)
    url = f"/offline/zoos/{zoo.id}/package"
    headers = {"Authorization": f"Bearer {create_token({'sub': str(visitor.id)})}"}
    payload = {"animal_ids": [tiger.id, cat.id]}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="https://testserver") as client:
        assert (await client.post(url, json=payload)).status_code == 401
        response = await client.post(url, headers=headers, json=payload)
        assert response.status_code == 200
        data = response.json()
        assert data["age_category_id"] == refs.age_category_id
        assert [x["animal_id"] for x in data["stops"]] == payload["animal_ids"]
        assert [x["text"] for x in data["stops"]] == ["Individual material.", "Species material."]
        assert data["stops"][0]["audio"]["path"].endswith("/" + filename)
        assert data["stops"][1]["audio"] is None
        assert data["media_bytes"] == audio_path.stat().st_size
        assert (await client.post(url, headers=headers, json={"animal_ids": [outsider.id]})).status_code == 422
        assert (await client.post(url, headers=headers, json={"animal_ids": [cat.id, cat.id]})).status_code == 422
