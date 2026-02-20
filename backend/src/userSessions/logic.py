from src.userSessions.dao import UserSessionDAO
from src.userSessions.model import UserSession
from src.userSessions.schemas import UserSessionCreate, UserSessionUpdate
from datetime import datetime, timezone
from fastapi import HTTPException, status, Request
from src.user.auth import verify_token


class UserSessionLogic(UserSessionDAO):
    @classmethod
    async def get_user_sessions(cls, user_id: int, skip_current: bool = False) -> list[UserSession]:
        if skip_current:
            sessions = await cls.get_except_current(user_id)
        else:
            sessions = await cls.get(user_id=user_id)
        return sessions
    
    @classmethod
    async def get_user_session(cls, session_id: int, user_id: int) -> UserSession:
        session = await cls.get_one_or_none_by_id(session_id)
        if not session or session.user_id != user_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Сессия не найдена"
            )
        return session
    
    @classmethod
    async def create_session(cls, user_id: int, session_data: UserSessionCreate) -> UserSession:
        if not session_data.refresh_token:
            raise ValueError("refresh_token обязателен для создания сессии")
        
        payload = verify_token(session_data.refresh_token, token_type="refresh")
        if not payload:
            raise ValueError("Невалидный refresh_token")
        
        session = await cls.add(
            user_id=user_id,
            refresh_token=session_data.refresh_token,
            device_info=session_data.device_info,
            created_at=datetime.now()
        )
        return session
    
    @classmethod
    async def update_session(cls, session_id: int, user_id: int, session_data: UserSessionUpdate) -> UserSession:
        session = await cls.get_one_or_none_by_id(id=session_id)
        if not session or session.user_id != user_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Сессия не найдена"
            )
        
        update_data = session_data.model_dump(exclude_unset=True)
        if update_data:
            await cls.update(id=session_id, **update_data)
        
        updated_session = await cls.get_one_or_none_by_id(id=session_id)
        return updated_session
    
    @classmethod
    async def delete_session(cls, session_id: int, user_id: int) -> dict:
        session = await cls.get_one_or_none_by_id(id=session_id)
        if not session or session.user_id != user_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Сессия не найдена"
            )
        
        deleted = await cls.delete(id=session_id)
        if deleted:
            return {"ok": True, "message": "Сессия успешно удалена"}
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Не удалось удалить сессию"
            )
    
    @classmethod
    async def delete_all_user_sessions(cls, user_id: int, current_session_token: str = None) -> dict:
        sessions = await cls.get(user_id=user_id)
        deleted_count = 0
        
        for session in sessions:
            # Проверяем, не является ли это текущей сессией
            if current_session_token and session.refresh_token == current_session_token:
                continue
            await cls.delete(session.id)
            deleted_count += 1
        
        return {
            "ok": True,
            "message": f"Удалено {deleted_count} сессий",
            "deleted_count": deleted_count
        }
    
    @classmethod
    async def get_current_session_info(cls, request: Request, current_user) -> dict:
        token = request.cookies.get('access_user_token')
        if not token:
            token = request.headers.get('Authorization', '').replace('Bearer ', '')
        
        # Получаем refresh token из cookie или заголовка
        refresh_token = request.cookies.get('refresh_token')
        
        # Находим сессию по refresh_token если он есть
        session = None
        if refresh_token:
            session = await cls.get_one_or_none(refresh_token=refresh_token)
        
        return {
            "ok": True,
            "user": {
                "id": current_user.id,
                "username": current_user.username,
                "email": current_user.email
            },
            "session": {
                "id": session.id if session else None,
                "device_info": session.device_info if session else request.headers.get('user-agent'),
                "created_at": session.created_at if session else None
            },
            "device_info": request.headers.get('user-agent'),
            "ip": request.client.host if request.client else None
        }
    
    @classmethod
    async def validate_session(cls, refresh_token: str, user_id: int) -> bool:
        #Проверяет, существует ли активная сессия с данным refresh token
        session = await cls.get_one_or_none(refresh_token=refresh_token, user_id=user_id)
        return session is not None
    
    @classmethod
    async def cleanup_expired_sessions(cls, user_id: int = None):
        #Удаляет сессии с истекшими refresh токенами
        if user_id:
            sessions = await cls.get(user_id=user_id)
        else:
            sessions = await cls.get()
        
        deleted_count = 0
        for session in sessions:
            payload = verify_token(session.refresh_token, token_type="refresh")
            if not payload:
                await cls.delete(session.id)
                deleted_count += 1
        
        return deleted_count