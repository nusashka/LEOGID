from src.verification.dao import VerificationDAO
from src.user.dao import UserDAO
from src.service.email import EmailService
from fastapi import HTTPException, status
from datetime import datetime, timedelta
import random
import string


class VerificationLogic:
    @classmethod
    async def send_verification_code(cls, user_id: int):
        # Получаем пользователя
        user = await UserDAO.get_one_by_id(id=user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )
        print(user.email, user.email_verified)
        
        # Проверяем, не подтвержден ли уже email
        if user.email_verified:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already verified"
            )
        
        # Проверяем, есть ли уже активный код
        existing_code = await VerificationDAO.get_active_code(user_id=user_id)
        if existing_code:
            # Если код еще не истек, можно либо вернуть ошибку, либо отправить тот же код
            if existing_code.expires_at > datetime.now():
                # Отправляем существующий код повторно
                email_sent = await EmailService.send_verification_code(
                    recipient=user.email, 
                    code=existing_code.code
                )
                if not email_sent:
                    raise HTTPException(
                        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                        detail="Failed to send email"
                    )
                return {"message": "Verification code resent", "code": existing_code.code}
            else:
                # Если истек, удаляем старые коды и создадим новый
                await VerificationDAO.deactivate_all_user_codes(user_id=user_id)
        
        print(existing_code)
        
        # Генерируем новый код
        code = cls._generate_code()
        expires_at = datetime.now() + timedelta(minutes=15)
        print(code)
        
        # Сохраняем код в БД
        await VerificationDAO.create_code(
            user_id=user_id, 
            code=code, 
            expires_at=expires_at
        )
        
        # Отправляем email
        email_sent = await EmailService.send_verification_code(
            recipient=user.email, 
            code=code
        )
        print(email_sent)
        if not email_sent:
            # Если email не отправился, удаляем созданный код
            await VerificationDAO.deactivate_all_user_codes(user_id=user_id)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to send email"
            )
        
        return {"message": "Verification code sent"}
    
    @classmethod
    async def verify_code(cls, user_id: int, code: str):
        # Получаем пользователя
        user = await UserDAO.get_one_by_id(id=user_id)
        if not user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User not found"
            )
        
        # Проверяем, не подтвержден ли уже email
        if user.email_verified:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already verified"
            )
        
        # Получаем код из БД
        verification = await VerificationDAO.get_code_by_value(
            user_id=user_id, 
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
            await VerificationDAO.mark_code_as_used(code_id=verification.id)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Verification code expired"
            )
        
        # Код верный - помечаем как использованный
        await VerificationDAO.mark_code_as_used(code_id=verification.id)
        
        # Подтверждаем email пользователя
        await VerificationDAO.update_user_verification_status(
            user_id=user_id, 
            verified=True
        )
        
        return {"message": "Email successfully verified"}
    
    @classmethod
    async def resend_code(cls, user_id: int):
        # Деактивируем старые коды
        await VerificationDAO.deactivate_all_user_codes(user_id=user_id)
        
        # Отправляем новый код
        return await cls.send_verification_code(user_id=user_id)
    
    @classmethod
    async def check_verification_status(cls, user_id: int) -> bool:
        """Проверяет, подтвержден ли email пользователя"""
        user = await UserDAO.get_one_by_id(id=user_id)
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