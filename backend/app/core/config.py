from functools import lru_cache
from pathlib import Path
from typing import List, Optional
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_ENV: str = "development"
    PORT: int = 8000

    DATABASE_URL: str = ""
    FIREBASE_PROJECT_ID: str = ""
    FIREBASE_SERVICE_ACCOUNT_FILE: str = ""
    FIREBASE_SERVICE_ACCOUNT_JSON: str = ""

    FRONTEND_ORIGINS: str = "http://localhost:5173"

    PREDICTION_API_URL: str = ""
    PREDICTION_API_SECRET: str = ""

    BOOTSTRAP_SECRET: str = ""
    ENABLE_DEMO_SEED: bool = False

    MAX_UPLOAD_BYTES: int = 10 * 1024 * 1024  # 10 MB

    @property
    def cors_origins(self) -> List[str]:
        return [
            origin.strip()
            for origin in self.FRONTEND_ORIGINS.split(",")
            if origin.strip()
        ]

    @property
    def firebase_service_account_path(self) -> Optional[Path]:
        raw = self.FIREBASE_SERVICE_ACCOUNT_FILE.strip()
        if not raw:
            return None
        p = Path(raw)
        return p if p.is_absolute() else (BACKEND_DIR / p).resolve()

    @property
    def is_production(self) -> bool:
        return self.APP_ENV.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
