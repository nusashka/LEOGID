# src/verification/router.py
from fastapi import APIRouter, Depends, BackgroundTasks
from src.verification.logic import VerificationLogic
from src.user.dependencies import get_current_user
from src.user.models import User


router = APIRouter(prefix="/verification", tags=["Verification"])

@router.post("/send-code")
async def send_verification_code(background_tasks: BackgroundTasks, current_user: User = Depends(get_current_user)):
    background_tasks.add_task(
        VerificationLogic.send_verification_code,
        current_user.id
    )
    return {"message": "Verification code will be sent shortly"}

@router.post("/verify")
async def verify_email_code(code: str, current_user: User = Depends(get_current_user)):
    result = await VerificationLogic.verify_code(current_user.id, code)
    return result

@router.post("/resend-code")
async def resend_verification_code(background_tasks: BackgroundTasks, current_user: User = Depends(get_current_user)):
    background_tasks.add_task(
        VerificationLogic.resend_code,
        current_user.id
    )
    return {"message": "New verification code will be sent shortly"}

@router.get("/status")
async def get_verification_status(current_user: User = Depends(get_current_user)):
    is_verified = await VerificationLogic.check_verification_status(current_user.id)
    return {"email_verified": is_verified}