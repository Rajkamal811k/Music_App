from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    ADMIN_USERNAME: str
    ADMIN_EMAIL: str
    ADMIN_PASSWORD: str

    APP_NAME: str
    DATABASE_URL: str

    SECRET_KEY: str
    ALGORITHM: str

    ACCESS_TOKEN_EXPIRE_MINUTES: int
    SUPABASE_URL: str = ""
    SUPABASE_SECRET_KEY: str = ""
    SUPABASE_STORAGE_BUCKET: str = "songs "      
    SUPABASE_SIGNED_URL_EXPIRES_SECONDS: int = 3600
    MAX_AUDIO_FILE_SIZE_MB: int = 20

    model_config = SettingsConfigDict(
        env_file=".env"
    )


settings = Settings()