from fastapi import FastAPI, Request
from pathlib import Path 
from fastapi.responses import JSONResponse
from fastapi.exceptions import HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import uvicorn
from src.config import settings
from src.exceptions import TokenExpiredException, TokenNoFoundException
from src.user.router import router as users_router
from src.classifiers.router import router as classifiers_router
from src.zoo.router import router as zoo_router
from src.animal.router import router as animal_router
from src.verification.router import router as verification_router
from src.favorites.router import router as favorites_router
from src.photo.router import router as photo_router
from src.quiz.router import router as quiz_router
from src.audio.router import router as audio_router
from src.description.router import router as description_router
from src.characteristic.router import router as characteristic_router


app = FastAPI(title='LEOGID')
PORT = 9000
HOST = "0.0.0.0"

Path(settings.ZOO_ICONS_PATH).mkdir(parents=True, exist_ok=True)
Path(settings.ANIMAL_ICONS_PATH).mkdir(parents=True, exist_ok=True)
Path(settings.CHARACTERISTIC_ICONS_PATH).mkdir(parents=True, exist_ok=True)
# Монтируем статические файлы
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:8081", "http://127.0.0.1:8081"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(users_router)
app.include_router(classifiers_router)
app.include_router(zoo_router)
app.include_router(animal_router)
app.include_router(verification_router)
app.include_router(favorites_router)
app.include_router(photo_router)
app.include_router(quiz_router)
app.include_router(audio_router)
app.include_router(description_router)
app.include_router(characteristic_router)


@app.exception_handler(TokenExpiredException)
async def token_expired_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail}
    )


@app.exception_handler(TokenNoFoundException)
async def token_no_found_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail}
    )

if __name__ == "__main__":
    uvicorn.run('src.main:app', host = HOST, port=PORT, reload = True)