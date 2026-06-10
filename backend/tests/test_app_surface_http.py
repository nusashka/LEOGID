import pytest

from src.config import settings


@pytest.mark.asyncio
async def test_sessions_router_is_not_mounted(client):
    response = await client.get("/sessions/")

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_quiz_attempts_results_route_is_exposed_in_openapi(client):
    unauthorized_response = await client.get("/openapi.json")
    assert unauthorized_response.status_code == 401

    response = await client.get("/openapi.json", auth=("admin", settings.ADMIN_PASSWORD))

    assert response.status_code == 200
    schema = response.json()
    assert "/sessions/" not in schema["paths"]
    attempts_operation = schema["paths"]["/quiz/attempts"]["get"]
    assert "Получить историю прохождения" in attempts_operation["summary"]

    get_operation = schema["paths"]["/quiz/attempts/results"]["get"]
    assert "Получить результаты всех викторин" in get_operation["summary"]
