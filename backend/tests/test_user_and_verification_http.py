import pytest


@pytest.mark.asyncio
async def test_register_user_over_http(client, db):
    age = await db.seed_age_category(code="kids", name="Kids")

    response = await client.post(
        "/user/register/",
        json={
            "email": "new-user@example.com",
            "password": "Password123",
            "username": "new-user",
            "age_category_id": age.id,
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["email"] == "new-user@example.com"
    assert data["username"] == "new-user"


@pytest.mark.asyncio
async def test_login_me_check_update_refresh_and_logout(client, auth_helpers):
    user, login_response = await auth_helpers["seed_and_login"](
        role="user",
        email_verified=False,
    )

    assert login_response.status_code == 200
    assert login_response.json()["ok"] is True

    me_response = await client.get("/user/me/")
    assert me_response.status_code == 200
    assert me_response.json()["id"] == user.id

    check_response = await client.get("/user/check/")
    assert check_response.status_code == 200
    assert check_response.json()["ok"] is True

    update_response = await client.put("/user/", json={"username": "updated-name"})
    assert update_response.status_code == 200
    assert update_response.json()["username"] == "updated-name"

    refresh_response = await client.post("/user/refresh/")
    assert refresh_response.status_code == 200
    assert refresh_response.json()["ok"] is True

    logout_response = await client.post("/user/logout/")
    assert logout_response.status_code == 200
    assert logout_response.json()["message"] == "Выход выполнен успешно"


@pytest.mark.asyncio
async def test_guest_auth_over_http(client, db):
    age = await db.seed_age_category(code="guest-age", name="Guest Age")

    response = await client.post("/user/guest", params={"age_category_id": age.id})

    assert response.status_code == 200
    data = response.json()
    assert data["ok"] is True
    assert "guest_token" in data


@pytest.mark.asyncio
async def test_verification_flow_over_http(client, auth_helpers, db):
    user, login_response = await auth_helpers["seed_and_login"](
        role="user",
        email="verify@example.com",
        password="Password123",
        username="verify-user",
        email_verified=False,
    )
    assert login_response.status_code == 200

    send_response = await client.post("/verification/send-code")
    assert send_response.status_code == 200

    code = await db.get_verification_code(user.id, "verification")
    verify_response = await client.post("/verification/verify", params={"code": code})
    assert verify_response.status_code == 200

    status_response = await client.get("/verification/status")
    assert status_response.status_code == 200
    assert status_response.json()["email_verified"] is True


@pytest.mark.asyncio
async def test_password_reset_flow_over_http(client, db):
    age = await db.seed_age_category(code="reset-age", name="Reset Age")
    user = await db.seed_user(
        email="reset@example.com",
        password="Password123",
        username="reset-user",
        age_category_id=age.id,
        role="user",
        email_verified=True,
    )

    send_code_response = await client.post(
        "/verification/send-reset-code",
        params={"email": user.email},
    )
    assert send_code_response.status_code == 200

    code = await db.get_verification_code(user.id, "reset")
    verify_code_response = await client.post(
        "/verification/verify-reset-code",
        params={"email": user.email, "code": code},
    )
    assert verify_code_response.status_code == 200
    assert verify_code_response.json()["ok"] is True

    reset_response = await client.put(
        "/user/reset_password",
        params={"password": "NewPassword123"},
    )
    assert reset_response.status_code == 200

    login_response = await client.post(
        "/user/login/",
        json={"email": user.email, "password": "NewPassword123"},
        headers={"user-agent": "pytest-agent/1.0"},
    )
    assert login_response.status_code == 200
    assert login_response.json()["ok"] is True
