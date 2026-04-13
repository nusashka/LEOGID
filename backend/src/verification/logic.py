from src.verification.dao import VerificationDAO
from src.user.dao import UserDAO
from src.service.email import EmailService
from fastapi import HTTPException, Response, status
from datetime import datetime, timedelta
import random
import string
from src.exceptions import NoUserException
from src.user.auth import create_reset_token, verify_token, set_token


class VerificationLogic(VerificationDAO):
    @classmethod
    async def send_verification_code(cls, user_id: int):       
        code = await cls.get_one_or_none(user_id=user_id, type='verification')
        if code:
            await cls.delete(id=code.id)
        
        user = await UserDAO.get_one_by_id(id=user_id)
        # Проверяем, не подтвержден ли уже email
        if user.email_verified:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already verified"
            )
        
        if code:
            if code.expires_at > datetime.now():
                email_sent = await EmailService.send_verification_code(
                    recipient=user.email, 
                    code=code.code
                )
                if not email_sent:
                    raise HTTPException(
                        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                        detail="Failed to send email"
                    )
                return {"message": "Verification code resent"}
            else:
                await cls.delete(id=code.id)
        
        code = cls._generate_code()
        expires_at = datetime.now() + timedelta(minutes=15)
        
        new_code = await cls.add(
            user_id=user_id, 
            code=code,
            type='verification',
            expires_at=expires_at
        )
        
        # Отправляем email
        email_sent = await EmailService.send_verification_code(
            recipient=user.email, 
            code=code
        )
        if not email_sent:
            # Если email не отправился, удаляем созданный код
            await cls.delete(id=new_code.id)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to send email"
            )
        
        return {'ok': True, "message": "Verification code sent"}
    
    @classmethod
    async def verify_code(cls, user_id: int, code: str):
        # Получаем пользователя
        user = await UserDAO.get_one_or_none_by_id(id=user_id)
        
        if user.email_verified:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already verified"
            )
        
        # Получаем код из БД
        verification = await cls.get_one_or_none(
            user_id=user_id,
            type='verification',
            code=code
        )
        
        if not verification:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid verification code"
            )
        
        # Проверяем, не истек ли код
        if datetime.now() > verification.expires_at:
            # Деактивируем истекший код
            await cls.delete(id=verification.id)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Verification code expired"
            )
        
        # Код верный - помечаем как использованный
        await cls.delete(id=verification.id)
        
        # Подтверждаем email пользователя
        await UserDAO.update(
            id=user_id, 
            email_verified=True
        )
        
        return {"message": "Email successfully verified"}
    
    @classmethod
    async def check_verification_status(cls, user_id: int) -> bool:
        """Проверяет, подтвержден ли email пользователя"""
        user = await UserDAO.get_one_or_none_by_id(id=user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )
        return user.email_verified
    
    @classmethod
    def _generate_code(cls) -> str:
        """Генерирует 6-значный цифровой код"""
        return ''.join(random.choices(string.digits, k=6))
    
    @classmethod
    async def send_reset_pass_code(cls, email: str):
        user = await UserDAO.get_one_or_none(email=email)
        if not user:
            raise NoUserException
        
        code = await cls.get_one_or_none(user_id=user.id, type='reset')
        if code:
            await cls.delete(id=code.id)
        
        code = cls._generate_code()
        expires_at = datetime.now() + timedelta(minutes=15)
        new_code = await cls.add(
            user_id=user.id, 
            code=code,
            type='reset',
            expires_at=expires_at
        )
        
        code_sent = await EmailService.send_reset_code(recipient=user.email, code=code)
        if not code_sent:
            await cls.delete(id=new_code.id)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to send email"
            )
            
        return {'ok': True, 'message': 'Код для смены пароля успешно отправлен!'}
    
    @classmethod
    async def verify_reset_code(cls, email: str, code: str, response: Response):
        user = await UserDAO.get_one_or_none(email=email)
        if not user:
            raise NoUserException
        
        verification = await cls.get_one_or_none(
            user_id=user.id,
            type='reset',
            code=code
        )
        
        if not verification:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid verification code"
            )
        
        # Проверяем, не истек ли код
        if datetime.now() > verification.expires_at:
            # Деактивируем истекший код
            await cls.delete(id=verification.id)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Verification code expired"
            )
        
        # Код верный - удаляем
        await cls.delete(id=verification.id)
        
        reset_token = create_reset_token({'sub': str(user.id)})
        set_token(token=reset_token, name='reset_user_token', response=response, max_age=1000)
        
        return {'ok': True, "message": "Reset code is right"}