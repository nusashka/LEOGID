from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict
import os

class Settings(BaseSettings):
    DB_HOST: str
    DB_PORT: int
    DB_NAME: str
    DB_USER: str
    DB_PASSWORD: str
    SECRET_KEY: str
    ALGORITHM: str
    COMPOSE_PROJECT_NAME: str
    UPLOAD_DIR: str
    ANIMAL_ICONS_DIR: str
    CHARACTERISTIC_ICONS_DIR: str
    ZOO_ICONS_DIR: str
    QUIZ_ICONS_DIR: str
    PHOTOS_STORAGE_DIR: str
    AUDIO_FILES_DIR: str
    MAIL_SERVER: str
    MAIL_PORT: str
    MAIL_USE_TLS: str
    MAIL_USERNAME: str
    MAIL_PASSWORD: str
    MAIL_DEFAULT_SENDER: str
    ADMIN_PASSWORD: str
    PGADMIN_EMAIL: str
    PGADMIN_PASSWORD: str
    
    model_config = SettingsConfigDict(
        env_file=os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".env"),
        env_file_encoding="utf-8"
    )
    
    @property
    def BASE_DIR(self) -> Path:
        # Базовая директория проекта
        return Path(__file__).parent.parent
    
    @property
    def UPLOAD_DIR_PATH(self) -> Path:
        # Полный путь к директории загрузок
        return Path(self.UPLOAD_DIR)
    
    @property
    def ZOO_ICONS_PATH(self) -> Path:
        # Полный путь к директории иконок зоопарков
        path = self.UPLOAD_DIR_PATH / self.ZOO_ICONS_DIR
        path.mkdir(parents=True, exist_ok=True)
        return path
    
    @property
    def ANIMAL_ICONS_PATH(self) -> Path:
        # Полный путь к директории иконок животных
        path = self.UPLOAD_DIR_PATH / self.ANIMAL_ICONS_DIR
        path.mkdir(parents=True, exist_ok=True)
        return path
    
    @property
    def PHOTOS_STORAGE_PATH(self) -> Path:
        # Полный путь к директории фотографий
        path = self.UPLOAD_DIR_PATH / self.PHOTOS_STORAGE_DIR
        path.mkdir(parents=True, exist_ok=True)
        return path
    
    @property
    def QUIZ_ICONS_PATH(self) -> Path:
        # Полный путь к директории фотографий
        path = self.UPLOAD_DIR_PATH / self.QUIZ_ICONS_DIR
        path.mkdir(parents=True, exist_ok=True)
        return path
    
    @property
    def AUDIO_FILES_PATH(self) -> Path:
        # Полный путь к директории фотографий
        path = self.UPLOAD_DIR_PATH / self.AUDIO_FILES_DIR
        path.mkdir(parents=True, exist_ok=True)
        return path
    
    @property
    def CHARACTERISTIC_ICONS_PATH(self) -> Path:
        # Полный путь к директории иконок характеристик
        path = self.UPLOAD_DIR_PATH / self.CHARACTERISTIC_ICONS_DIR
        path.mkdir(parents=True, exist_ok=True)
        return path
    
    
settings = Settings() 

def get_db_url():
    return (f"postgresql+asyncpg://{settings.DB_USER}:{settings.DB_PASSWORD}@"
            f"{settings.DB_HOST}:{settings.DB_PORT}/{settings.DB_NAME}")
    
def get_auth_data():
    return {"secret_key": settings.SECRET_KEY, "algorithm": settings.ALGORITHM}
