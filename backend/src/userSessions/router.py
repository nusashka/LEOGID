from fastapi import APIRouter, Depends, Request
from typing import List
from src.userSessions.schemas import (
    UserSessionCreate,
    UserSessionUpdate,
    UserSessionResponse
)
from src.userSessions.logic import UserSessionLogic
from src.user.dependencies import get_current_user
from src.user.models import User

router = APIRouter(prefix='/sessions', tags=['User Sessions'])


@router.get('/', response_model=List[UserSessionResponse])
async def get_all_sessions(
    skip_current: bool = False,
    current_user: User = Depends(get_current_user)
) -> List[UserSessionResponse]:
    sessions = await UserSessionLogic.get_user_sessions(current_user.id, skip_current)
    return sessions


@router.get('/{session_id}', response_model=UserSessionResponse)
async def get_session(
    session_id: int,
    current_user: User = Depends(get_current_user)
) -> UserSessionResponse:
    session = await UserSessionLogic.get_user_session(session_id, current_user.id)
    return session


@router.post('/', response_model=UserSessionResponse, status_code=201)
async def create_session(
    session_data: UserSessionCreate,
    current_user: User = Depends(get_current_user)
) -> UserSessionResponse:
    new_session = await UserSessionLogic.create_session(current_user.id, session_data)
    return new_session


@router.put('/{session_id}', response_model=UserSessionResponse)
async def update_session(
    session_id: int,
    session_data: UserSessionUpdate,
    current_user: User = Depends(get_current_user)
) -> UserSessionResponse:
    updated_session = await UserSessionLogic.update_session(session_id, current_user.id, session_data)
    return updated_session


@router.delete('/{session_id}')
async def delete_session(
    session_id: int,
    current_user: User = Depends(get_current_user)
) -> dict:
    result = await UserSessionLogic.delete_session(session_id, current_user.id)
    return result


@router.delete('/all/')
async def delete_all_sessions(
    request: Request,
    current_user: User = Depends(get_current_user)
) -> dict:
    refresh_token = request.cookies.get('refresh_token')
    result = await UserSessionLogic.delete_all_user_sessions(current_user.id, refresh_token)
    return result


@router.get('/current/info')
async def get_current_session_info(
    request: Request,
    current_user: User = Depends(get_current_user)
) -> dict:
    session_info = await UserSessionLogic.get_current_session_info(request, current_user)
    return session_info


@router.post('/cleanup/')
async def cleanup_expired_sessions(
    current_user: User = Depends(get_current_user)
) -> dict:
    deleted = await UserSessionLogic.cleanup_expired_sessions(current_user.id)
    return {"ok": True, "deleted": deleted}