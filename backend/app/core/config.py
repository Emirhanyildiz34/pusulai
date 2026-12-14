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

    # CORS (comma-separated origins for production, e.g. https://pusulaiyks.com,https://www.pusulaiyks.com)
    cors_origins: str = ""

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
        elif self.database_url.startswith("postgres://"):
            self.database_url = self.database_url.replace("postgres://", "postgresql+asyncpg://", 1)
        elif self.database_url.startswith("postgresql://"):
            self.database_url = self.database_url.replace("postgresql://", "postgresql+asyncpg://", 1)
        if "postgresql+asyncpg://" in self.database_url:
            from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
            parts = urlsplit(self.database_url)
            q = []
            for k, v in parse_qsl(parts.query, keep_blank_values=True):
                if k == "channel_binding":
                    continue
                if k == "sslmode":
                    q.append(("ssl", v))
                else:
                    q.append((k, v))
            self.database_url = urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(q), parts.fragment))


settings = Settings()
