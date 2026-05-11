from datetime import timezone, timedelta, datetime
from fastapi import Response
from pydantic import EmailStr
from src.config import get_auth_data
from jose import ExpiredSignatureError, JWTError, jwt
import bcrypt
from src.user.dao import UserDAO

def create_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(days = 1)
    to_encode.update({"exp": expire})
    auth_data = get_auth_data()
    encode_jwt = jwt.encode(to_encode, key=auth_data['secret_key'], algorithm=auth_data['algorithm'])
    return encode_jwt

def create_refresh_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(days=30)  # 30 дней
    to_encode.update({
        "exp": expire,
        "type": "refresh"
    })
    auth_data = get_auth_data()
    encode_jwt = jwt.encode(to_encode, key=auth_data['secret_key'], algorithm=auth_data['algorithm'])
    return encode_jwt

def create_reset_token(data: dict) -> str:
    """Создает временный токен для сброса пароля (действует 10 минут)"""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=10)
    to_encode.update({
        "exp": expire,
        "type": "reset"
    })
    auth_data = get_auth_data()
    encode_jwt = jwt.encode(to_encode, key=auth_data['secret_key'], algorithm=auth_data['algorithm'])
    return encode_jwt

def verify_token(token: str, token_type: str = None):
    try:
        auth_data = get_auth_data()
        payload = jwt.decode(token, key=auth_data['secret_key'], algorithms=auth_data['algorithm'])
        
        if token_type and payload.get('type') != token_type:
            return None
            
        return payload
    except JWTError:
        return None
    except ExpiredSignatureError:
        return None
    
def set_token(token, name: str, response: Response, max_age: int | None = None):
    response.set_cookie(
        key=name,
        value=token, 
        httponly=True, secure=True, 
        samesite='None',
        max_age = max_age
    )
    return response

def get_pass_hashed(password: str):
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(plain_pass: str, hashed_password: str):
    return bcrypt.checkpw(
        plain_pass.encode("utf-8"),
        hashed_password.encode("utf-8"),
    )

async def authenticate_user(email: EmailStr, password: str):
    user = await UserDAO.get_one_or_none(email=email)
    if not user or verify_password(plain_pass=password, hashed_password=user.password) is False:
        return None
    return user
