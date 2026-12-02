from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "Helal Ahmar Crisis Management"
    PROJECT_VERSION: str = "0.1.0"
    API_PREFIX: str = "/api"

    DEBUG: bool = True

    VOLUNTEER_ROLE: str = "volunteer"
    CRISIS_MANAGER_ROLE: str = "crisis_manager"

    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    model_config = SettingsConfigDict(
        env_file="Back-End/.env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()