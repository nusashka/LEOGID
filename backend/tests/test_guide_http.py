import json
from types import SimpleNamespace

import pytest
import pytest_asyncio
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient


@pytest_asyncio.fixture
async def guide_client(monkeypatch):
    from src.guide import provider, router
    from src.guide.limits import WindowLimit

    def disabled_config(name, default=None):
        assert name == "GUIDE_OPENAI_ENABLED"
        return "0"

    monkeypatch.setattr(provider, "os", SimpleNamespace(getenv=disabled_config))
    monkeypatch.setattr(provider, "_limits", WindowLimit(48, 3600))
    monkeypatch.setattr(router, "_limit", WindowLimit(120, 60))
    guide_app = FastAPI()
    guide_app.include_router(router.router)
    async with AsyncClient(transport=ASGITransport(app=guide_app), base_url="https://testserver") as client:
        yield client


def session_header(subject_id, **claims):
    from src.user.auth import create_token

    return {"Authorization": f"Bearer {create_token({'sub': str(subject_id), **claims})}"}


@pytest_asyncio.fixture
async def material(db):
    from src.animal.model import Animal
    from src.characteristic.model import AnimalCharacteristic, Characteristic
    from src.classifiers.models import Kind
    from src.description.model import Description
    from src.zoo.model import Zoo

    refs = await db.seed_refs()
    age = await db.seed_age_category(name="Younger visitor")
    other_age_id = refs.age_category_id
    user = await db.seed_user(
        email="guide-visitor@example.test", password="Test12345", username="Guide visitor", age_category_id=age.id,
    )
    zoo_fields = dict(phone_num="123", city_id=refs.city_id, street_id=refs.street_id, house_id=refs.house_id, latitude=1.0, longitude=2.0)
    zoo = await db.add(Zoo, name="Current zoo", **zoo_fields)
    other_zoo = await db.add(Zoo, name="Other zoo", **zoo_fields)
    kind = await db.add(Kind, code="guide-lion", name="Лев", description=None)
    animal = await db.add(Animal, name="Лео", kind_id=kind.id, zoo_id=zoo.id)
    other_animal = await db.add(Animal, name="Другой лев", kind_id=kind.id, zoo_id=other_zoo.id)
    empty_animal = await db.add(Animal, name="Лев без карточки", kind_id=kind.id, zoo_id=zoo.id)
    description = await db.add(
        Description, name="Лео в зоопарке", animal_id=animal.id, kind_id=kind.id, age_category_id=age.id,
        text="Лео обитает в саванне. Он питается мясом. В природе львы живут до 14 лет.",
    )
    for owner_id, age_id, text in (
        (animal.id, other_age_id, "Лео весит 777 кг."),
        (other_animal.id, age.id, "Другой лев весит 888 кг."),
        (None, age.id, "Львы весят 999 кг."),
    ):
        await db.add(Description, name="Не для этой карточки", animal_id=owner_id, kind_id=kind.id, age_category_id=age_id, text=text)

    diet = await db.add(Characteristic, name="Рацион", zoo_id=zoo.id)
    family = await db.add(Characteristic, name="Семейство", zoo_id=None)
    weight = await db.add(Characteristic, name="Вес", zoo_id=other_zoo.id, unit="кг")
    older_weight = await db.add(Characteristic, name="Масса тела", zoo_id=None, unit="кг")
    diet_value = await db.add(AnimalCharacteristic, animal_id=animal.id, age_category_id=age.id, characteristic_id=diet.id, value="Мясо и птица")
    await db.add(AnimalCharacteristic, animal_id=animal.id, age_category_id=age.id, characteristic_id=family.id, value="Кошачьи")
    foreign_value = await db.add(AnimalCharacteristic, animal_id=animal.id, age_category_id=age.id, characteristic_id=weight.id, value="999")
    await db.add(AnimalCharacteristic, animal_id=animal.id, age_category_id=other_age_id, characteristic_id=older_weight.id, value="777")

    return SimpleNamespace(
        path=f"/guide/animals/{animal.id}",
        empty_path=f"/guide/animals/{empty_animal.id}",
        headers=session_header(user.id, age_category_id=other_age_id),
        user=user, description=description, diet_value=diet_value, foreign_value=foreign_value,
    )


async def test_guide_returns_exact_current_age_quotes(guide_client, material):
    response = await guide_client.get(f"{material.path}/suggestions", headers=material.headers)
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    suggestions = response.json()
    assert suggestions["status"] == "ready"
    assert {item["id"].split(":")[0] for item in suggestions["suggestions"]} == {"overview", "diet", "habitat", "lifespan", "fact"}

    response = await guide_client.post(f"{material.path}/ask", json={"question": "Где обитает лев?"}, headers=material.headers)
    assert response.status_code == 200
    data = response.json()
    assert data == {
        "status": "answered", "mode": "extractive", "model_unavailable": False,
        "answer": "Лео обитает в саванне.",
        "source": {"kind": "description", "id": material.description.id, "title": material.description.name,
                   "excerpt": "Лео обитает в саванне.", "unit": None},
    }
    assert data["answer"] in material.description.text

    response = await guide_client.post(f"{material.path}/ask", json={"topic_id": "diet"}, headers=material.headers)
    assert response.status_code == 200
    data = response.json()
    assert data["answer"] == data["source"]["excerpt"] == material.diet_value.value
    assert data["source"]["kind"] == "characteristic"
    assert data["source"]["id"] == material.diet_value.id

    response = await guide_client.post(f"{material.path}/ask", json={"question": "Какое семейство?"}, headers=material.headers)
    assert response.json()["source"]["excerpt"] == "Кошачьи"


async def test_guide_declines_unrelated_and_cross_scope_requests(guide_client, material):
    response = await guide_client.get(f"{material.empty_path}/suggestions", headers=material.headers)
    assert response.json() == {"status": "insufficient_material", "suggestions": []}
    for question in (
        {"topic_id": "weight"},
        {"topic_id": f"fact:{material.foreign_value.id}"},
        {"question": "Где обитает тигр?"},
        {"question": "Почему Лео ест мясо?"},
    ):
        response = await guide_client.post(f"{material.path}/ask", json=question, headers=material.headers)
        assert response.status_code == 200
        assert response.json() == {"status": "insufficient_material"}


async def test_guide_requires_registered_session_and_age(guide_client, material, db):
    path = f"{material.path}/suggestions"
    assert (await guide_client.get(path)).status_code == 401
    guest = session_header("guide-guest", is_guest=True, age_category_id=material.user.age_category_id)
    assert (await guide_client.get(path, headers=guest)).status_code == 403
    assert (await guide_client.post(f"{material.path}/ask", headers=guest, json={"topic_id": "diet"})).status_code == 403
    age_required = await db.seed_user(
        email="guide-no-age@example.test", password="Test12345", username="No age", age_category_id=None,
    )
    response = await guide_client.get(path, headers=session_header(age_required.id))
    assert response.json() == {"status": "age_required", "suggestions": []}
    assert (await guide_client.get("/guide/animals/999999/suggestions", headers=material.headers)).status_code == 404


async def test_guide_does_not_echo_invalid_question(guide_client, material):
    marker = "PRIVATE-visitor-input"
    for payload, expected_status in (
        ({"question": marker, "topic_id": "diet"}, 422),
        ({"question": marker, "age_category_id": 123}, 422),
        ({"question": marker * 30}, 422),
        ({"question": marker * 300}, 413),
    ):
        response = await guide_client.post(f"{material.path}/ask", json=payload, headers=material.headers)
        assert response.status_code == expected_status
        assert marker not in response.text
        assert response.headers["cache-control"] == "no-store"
    malformed = await guide_client.post(
        f"{material.path}/ask", content=f'{{"question":"{marker}',
        headers={**material.headers, "Content-Type": "application/json"},
    )
    assert malformed.status_code == 422
    assert marker not in malformed.text


@pytest.mark.parametrize("provider_status,provider_reply,expected_mode", [
    (200, "2", "model_ranked"),
    (200, "99", "extractive"),
    (200, "2. Invented answer", "extractive"),
    (503, None, "extractive"),
])
async def test_guide_model_only_ranks_approved_tags(guide_client, material, monkeypatch, provider_status, provider_reply, expected_mode):
    from src.guide import provider

    config = {"GUIDE_OPENAI_ENABLED": "1", "GUIDE_OPENAI_MODEL": "test-model", "GUIDE_OPENAI_API_KEY": "test-only-token"}
    monkeypatch.setattr(provider, "os", SimpleNamespace(getenv=config.get))
    sent = []

    class FakeConnection:
        def __init__(self, host, timeout):
            assert host == "api.openai.com"
            assert 0 < timeout <= 3

        def request(self, method, path, body, headers):
            assert (method, path) == ("POST", "/v1/chat/completions")
            sent.append(json.loads(body))

        def getresponse(self):
            body = {"choices": [{"finish_reason": "stop", "message": {"content": provider_reply}}]}
            return SimpleNamespace(status=provider_status, read=lambda _: json.dumps(body).encode())

        def close(self):
            pass

    monkeypatch.setattr(provider.http.client, "HTTPSConnection", FakeConnection)
    response = await guide_client.post(f"{material.path}/ask", json={"question": "Чем питается Лео???"}, headers=material.headers)
    assert response.status_code == 200
    assert len(sent) == 1 and sent[0]["store"] is False
    assert json.loads(sent[0]["messages"][1]["content"]) == {
        "topic": "diet", "candidates": [{"id": 1, "tags": ["named_field"]}, {"id": 2, "tags": ["feeding"]}],
    }
    answer = response.json()
    assert answer["mode"] == expected_mode
    assert answer["model_unavailable"] is (expected_mode == "extractive")
    expected_quote = "Он питается мясом." if expected_mode == "model_ranked" else material.diet_value.value
    assert answer["answer"] == answer["source"]["excerpt"] == expected_quote


async def test_guide_returns_retryable_errors(guide_client, material, monkeypatch):
    from src.guide import router
    from src.guide.limits import WindowLimit

    async def offline(*args):
        raise OSError("private database details")

    monkeypatch.setattr(router, "load_material", offline)
    monkeypatch.setattr(router, "_limit", WindowLimit(1, 60))
    path = f"{material.path}/suggestions"
    response = await guide_client.get(path, headers=material.headers)
    assert response.status_code == 503
    assert response.json() == {"detail": "Гид временно недоступен"}
    retry = await guide_client.get(path, headers=material.headers)
    assert retry.status_code == 429
    assert 0 < int(retry.headers["retry-after"]) <= 60
