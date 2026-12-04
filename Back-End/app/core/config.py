

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "Helal Ahmar Crisis Management"
    PROJECT_VERSION: str = "0.1.0"
    API_PREFIX: str = "/api"
    DEBUG: bool = True

    # User roles
    VOLUNTEER_ROLE: str = "volunteer"
    CRISIS_MANAGER_ROLE: str = "crisis_manager"

    # Database settings
    DB_DRIVER: str = "ODBC Driver 17 for SQL Server"
    DB_SERVER: str = "LAPTOP-GUQCMLL2"
    DB_NAME: str = "HelalAhmarDB"
    DB_TRUSTED_CONNECTION: bool = True
    DB_TRUST_SERVER_CERTIFICATE: bool = True

    # JWT settings
    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    # Password reset settings
    PASSWORD_RESET_CODE_EXPIRE_MINUTES: int = 10
    PASSWORD_RESET_RESEND_COOLDOWN_SECONDS: int = 60
    PASSWORD_RESET_MAX_ATTEMPTS: int = 5

    # Email settings
    SMTP_HOST: str | None = None
    SMTP_PORT: int = 587
    SMTP_USERNAME: str | None = None
    SMTP_PASSWORD: str | None = None
    SMTP_FROM_EMAIL: str | None = None
    SMTP_USE_TLS: bool = True

    model_config = SettingsConfigDict(
        env_file="Back-End/.env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
