from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "himra-ai-service"
    log_level: str = "info"
    internal_service_token: str

    s3_endpoint: str = "http://minio:9000"
    s3_region: str = "us-east-1"
    s3_access_key: str
    s3_secret_key: str
    s3_bucket: str = "himra-audio"
    s3_force_path_style: bool = True

    whisper_model: str = "tiny"
    whisper_device: str = "cpu"
    whisper_compute_type: str = "int8"
    work_dir: str = "/tmp/himra-ai"


@lru_cache
def get_settings() -> Settings:
    return Settings()
