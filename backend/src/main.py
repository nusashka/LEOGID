import secrets
from pathlib import Path 

from fastapi import Depends, FastAPI, Request, status
from fastapi.exceptions import HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.responses import JSONResponse
from fastapi.security import HTTPBasic, HTTPBasicCredentials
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
from src.content_quality.router import router as content_quality_router
from src.guide.router import router as guide_router
from src.offline.router import router as offline_router


API_PREFIX = "/api"

app = FastAPI(
	title='LEOGID',
	docs_url=None,
	redoc_url=None,
	openapi_url=None,
	servers=[{"url": API_PREFIX}],
)
docs_security = HTTPBasic()
PORT = 9000
HOST = "0.0.0.0"

Path(settings.ZOO_ICONS_PATH).mkdir(parents=True, exist_ok=True)
Path(settings.ANIMAL_ICONS_PATH).mkdir(parents=True, exist_ok=True)
Path(settings.CHARACTERISTIC_ICONS_PATH).mkdir(parents=True, exist_ok=True)
# Монтируем статические файлы
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:8081", "http://127.0.0.1:8081", "https://leogid.bounceme.net"],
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
app.include_router(content_quality_router)
app.include_router(guide_router)
app.include_router(offline_router)


@app.get("/health", include_in_schema=False)
async def health():
    return {"status": "ok"}


def require_docs_auth(credentials: HTTPBasicCredentials = Depends(docs_security)):
    username_ok = secrets.compare_digest(credentials.username, "admin")
    password_ok = secrets.compare_digest(credentials.password, settings.ADMIN_PASSWORD)

    if not (username_ok and password_ok):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid docs credentials",
            headers={"WWW-Authenticate": "Basic"},
        )


@app.get("/docs", include_in_schema=False)
async def protected_docs(_: None = Depends(require_docs_auth)):
    return get_swagger_ui_html(
        openapi_url=f"{API_PREFIX}/openapi.json",
        title=f"{app.title} - Swagger UI",
    )


@app.get("/openapi.json", include_in_schema=False)
async def protected_openapi(_: None = Depends(require_docs_auth)):
    return app.openapi()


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
