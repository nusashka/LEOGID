import pytest


@pytest.mark.asyncio
async def test_sessions_router_is_not_mounted(client):
    response = await client.get("/sessions/")

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_quiz_attempts_results_route_is_exposed_in_openapi(client):
    response = await client.get("/openapi.json")

    assert response.status_code == 200
    schema = response.json()
    assert "/sessions/" not in schema["paths"]
    get_operation = schema["paths"]["/quiz/attempts"]["get"]
    assert "Получить результаты всех викторин" in get_operation["summary"]
