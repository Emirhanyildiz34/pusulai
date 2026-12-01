from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
ENV_FILE = BACKEND_DIR / ".env"
SQLITE_DB_PATH = (BACKEND_DIR / "yks.db").as_posix()


class Settings(BaseSettings):
    """Application-wide configuration loaded from environment variables."""

    app_name: str = "PusulAI"
    environment: str = "dev"
    database_url: str = f"sqlite+aiosqlite:///{SQLITE_DB_PATH}"

    # JWT
    jwt_secret: str = "change-me-in-production-use-long-random-string"
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 60
    refresh_token_days: int = 30

    # OpenAI (PRO tier AI analysis)
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    
    # Gemini (AI Solver)
    gemini_api_key: str = ""

    # YKS exam date (used for countdown) — updated yearly
    yks_tyt_date: str = "2027-06-14"
    yks_ayt_date: str = "2027-06-15"

    model_config = SettingsConfigDict(
        env_file=(str(ENV_FILE), ".env"),
        extra="ignore"
    )

    def model_post_init(self, __context):
        if self.database_url.startswith("sqlite+aiosqlite:///./"):
            rel_name = self.database_url.replace("sqlite+aiosqlite:///./", "")
            abs_path = (BACKEND_DIR / rel_name).as_posix()
            self.database_url = f"sqlite+aiosqlite:///{abs_path}"


settings = Settings()
