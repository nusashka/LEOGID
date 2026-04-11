from fastapi import BackgroundTasks, HTTPException, Request, Response, status
from src.verification.logic import VerificationLogic
from src.userSessions.schemas import UserSessionCreate, UserSessionUpdate
from src.user.dao import UserDAO
from src.exceptions import UserAlreadyExistsException, IncorrectEmailOrPasswordException
from src.user.auth import get_pass_hashed, authenticate_user, create_token, create_refresh_token, verify_token, set_token
from src.userSessions.logic import UserSessionLogic
from src.animal.logic import AnimalLogic


class UserLogic(UserDAO):
    @classmethod
    async def register(cls, user_data, background_tasks: BackgroundTasks) -> dict:
        user = await cls.get_one_or_none(email=user_data.email)
        if user:
            raise UserAlreadyExistsException
        
        hashed_password = get_pass_hashed(user_data.password)
        
        new_user = await cls.add(
            email = user_data.email,
            username = user_data.username,
            password = hashed_password,
            age_category_id = user_data.age_category_id,
        )
        background_tasks.add_task(
            VerificationLogic.send_verification_code,
            new_user.id
        )
        
        return {"user": new_user, "message": "Registration successful. Please check your email for verification code."}

    async def auth(user_data: str, response: Response, request: Request) -> dict:
        user = await authenticate_user(**user_data.model_dump())
        if user is None:
            raise IncorrectEmailOrPasswordException
        
        access_token = create_token({'sub': str(user.id)})
        refresh_token = create_refresh_token({'sub': str(user.id)})
         
        set_token(token=access_token, name='access_user_token', response=response, max_age=1000)
        set_token(token=refresh_token, name='refresh_token', response=response, max_age=2592000)
            
        device_info = request.headers.get('user-agent', 'Unknown device')
        session_data = UserSessionCreate(
            device_info=device_info,
            refresh_token=refresh_token
        )
        session = await UserSessionLogic.create_session(
            user_id=user.id,
            session_data=session_data
        )
        
        return {
            'ok': True,
            'access_token': access_token,
            'refresh_token': refresh_token,
            'session_id': session.id,
            'user': {
                'id': user.id,
                'email': user.email,
                'username': user.username
            },
            'message': 'Авторизация успешна'
        }
    
    @classmethod
    async def refresh_session(cls, refresh_token: str, response: Response) -> dict:
        #Обновление токенов доступа и обновления
        payload = verify_token(refresh_token, token_type="refresh")
        if not payload:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Недействительный refresh token"
            )
        
        user_id = int(payload.get('sub'))
        
        session = await UserSessionLogic.get_one_or_none(refresh_token=refresh_token, user_id=user_id)
        
        if not session:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Сессия не найдена"
            )
        
        new_access_token = create_token({'sub': str(user_id)})
        new_refresh_token = create_refresh_token({'sub': str(user_id)})
        
        await UserSessionLogic.update_session(
            session_id=session.id,
            user_id=user_id,
            session_data=UserSessionUpdate(refresh_token=new_refresh_token)
        )
        
        set_token(token=new_access_token, name='access_user_token', response=response, max_age=10000)
        set_token(token=new_refresh_token, name='refresh_token', response=response, max_age=2592000)
        
        return {
            'ok': True,
            'access_token': new_access_token,
            'refresh_token': new_refresh_token,
            'message': 'Токены обновлены'
        }
        
    async def logout(request: Request, response: Response, user: str):
        # Удаляем текущую сессию из БД
        refresh_token = request.cookies.get('refresh_token')
        if refresh_token:
            session = await UserSessionLogic.get_one_or_none(refresh_token=refresh_token)
            if session:
                await UserSessionLogic.delete_session(session.id, user.id)
        
        # Удаляем куки
        response.delete_cookie(
            key="access_user_token",
            path="/",
            secure=True,
            samesite="None"
        )
        response.delete_cookie(
            key="refresh_token",
            path="/",
            secure=True,
            samesite="None"
        )
        
        return {"message": "Выход выполнен успешно"}
    
    async def as_guest(response: Response) -> dict:
        guest_token = create_token({"isGuest": True})
        set_token(token=guest_token, name='guest_token', response=response)
        
        return {
            'ok': True,
            'guest_token': guest_token,
            'message': 'Добавлен токен для гостя'
        }
        
    @classmethod 
    async def add_favorite_animal(cls, user_id: int, animal_id: int):
        animal = await AnimalLogic.get_animal_by_id(id=animal_id)
        if not animal:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Такого животного не существует')
        
    @classmethod
    async def update_user(cls, user_id: int, request: Request, response: Response, **values):
        reset_token = request.cookies.get('reset_user_token')
        if not reset_token:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail='Введите код подтверждения')
        response.delete_cookie(
            key="reset_user_token",
            path="/",
            secure=True,
            samesite="None"
        )
        if not values:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Нет полей для обновления"
            )
        
        return await cls.update(id=user_id, **values)