from fastapi import APIRouter, BackgroundTasks, Depends, Response, Request
from src.user.schemas import SUserRegisterValidate, SUserAuth, SUser, SUserUpdate
from src.user.logic import UserLogic
from src.user.dependencies import get_current_user, get_guest_or_user, get_refresh_token, get_user_for_pass_reset


router = APIRouter(prefix='/user', tags=['Auth'])

@router.post('/register/', response_model = SUser)
async def register_user(user_data: SUserRegisterValidate, background_tasks: BackgroundTasks) -> dict:
    new_user = await UserLogic.register(user_data, background_tasks)
    return new_user

@router.get('/me/', response_model=SUser)
async def get_user(user: str = Depends(get_current_user)):
    return user

@router.post("/login/")
async def auth_user(user_data: SUserAuth, response: Response, request: Request) -> dict:
    auth_data = await UserLogic.auth(user_data=user_data, response = response, request = request)
    return auth_data

@router.post("/guest")
async def auth_guest(response: Response, age_category_id: int) -> dict:
    return await UserLogic.as_guest(response=response, age_category_id=age_category_id)

@router.get("/check/")
async def check_user(user: str = Depends(get_current_user)):
    if user:
        return {"ok": True, "user": {"id": user.id, "username": user.username, "email": user.email}}
    else:
        return {"ok": False}

@router.post("/logout/")
async def logout_user(request: Request, response: Response, user: dict = Depends(get_guest_or_user)):
    return await UserLogic.logout(request, response, user)

@router.post("/refresh/")
async def refresh_token(
    response: Response,
    refresh_token: str = Depends(get_refresh_token)
) -> dict:    
    return await UserLogic.refresh_session(refresh_token, response)

@router.put('/', summary='Обновить пользователя', response_model=SUser)
async def update_user(user_info: SUserUpdate, user: str = Depends(get_current_user)):
    values = user_info.model_dump(exclude_unset=True)
    return await UserLogic.update(id=user.id, **values)

@router.put('/reset_password', summary='Сменить пароль', response_model=SUser)
async def reset_password(password: str, response: Response, user: str = Depends(get_user_for_pass_reset)):
    return await UserLogic.reset_pass(response=response, user_id=user.id, password=password)