from fastapi import Depends, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from src.exceptions import TokenNoFoundException, NoJwtException, TokenExpiredException, NoUserIdException, NoUserException, ForbiddenException
from src.user.auth import get_auth_data
from src.user.schemas import SessionSubject
from jose import jwt, JWTError
from datetime import datetime, timezone
from src.user.dao import UserDAO


security = HTTPBearer(auto_error=False)

async def get_token(request: Request, credentials: HTTPAuthorizationCredentials = Depends(security)):
    if credentials:
        return credentials.credentials

    token = request.cookies.get("access_user_token")
    if token:
        return token
    
    token = request.cookies.get('guest_token')
    if token: 
        return token
    
    raise TokenNoFoundException

async def get_refresh_token(request: Request, credentials: HTTPAuthorizationCredentials = Depends(security)):
    if credentials:
        return credentials.credentials

    token = request.cookies.get("refresh_token")
    if token:
        return token
    
    raise TokenNoFoundException

async def get_reset_token(request: Request, credentials: HTTPAuthorizationCredentials = Depends(security)):
    if credentials:
        return credentials.credentials
    
    token = request.cookies.get("reset_user_token")
    if token:
        return token
    
    raise TokenNoFoundException

async def get_current_user(token: str = Depends(get_token)):
    try:
        auth_data = get_auth_data()
        payload = jwt.decode(token, key=auth_data['secret_key'], algorithms=auth_data['algorithm'])
    except JWTError:
        raise NoJwtException
    
    expire: str = payload.get('exp')
    expire_time = datetime.fromtimestamp(int(expire), tz=timezone.utc)
    if not expire or expire_time < datetime.now(timezone.utc):
        raise TokenExpiredException
    
    if payload.get('is_guest'):
        raise ForbiddenException
    
    user_id: str = payload.get('sub')
    if not user_id:
        raise NoUserIdException
    
    user = await UserDAO.get_one_or_none_by_id(id = int(user_id))
    if not user:
        raise NoUserException
    
    return user

async def get_user_for_pass_reset(token: str = Depends(get_reset_token)):
    try:
        auth_data = get_auth_data()
        payload = jwt.decode(token, key=auth_data['secret_key'], algorithms=auth_data['algorithm'])
    except JWTError:
        raise NoJwtException
    
    expire: str = payload.get('exp')
    expire_time = datetime.fromtimestamp(int(expire), tz=timezone.utc)
    if not expire or expire_time < datetime.now(timezone.utc):
        raise TokenExpiredException
    
    user_id: str = payload.get('sub')
    if not user_id:
        raise NoUserIdException
    
    user = await UserDAO.get_one_or_none_by_id(id = int(user_id))
    if not user:
        raise NoUserException
    
    return user

async def get_guest_or_user(token: str = Depends(get_token)):
    try:
        auth_data = get_auth_data()
        payload = jwt.decode(token, key=auth_data['secret_key'], algorithms=auth_data['algorithm'])
    except JWTError:
        raise NoJwtException
    
    if not payload.get('is_guest'):
        return await get_current_user(token)
    
    guest_id = payload.get("sub")
    return SessionSubject(
            id=guest_id,
            role="guest",
            is_guest=True,
            age_category_id=payload.get("age_category_id"),
            current_zoo_id=payload.get("current_zoo_id")
        )

async def get_current_admin(current_user = Depends(get_current_user)):
    if not current_user or current_user.role != 'admin':
        raise ForbiddenException
    return current_user
