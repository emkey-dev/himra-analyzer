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

    # small >> tiny for lyric fidelity on CPU; use medium if you have GPU/time
    whisper_model: str = "small"
    whisper_device: str = "cpu"
    whisper_compute_type: str = "int8"
    whisper_language: str = "fr"
    whisper_vad_filter: bool = False
    whisper_beam_size: int = 5
    whisper_initial_prompt: str = (
        "Paroles de rap ivoirien en français et nouchi. "
        "Transcrire exactement ce qui est chanté ou parlé."
    )
    work_dir: str = "/tmp/himra-ai"


@lru_cache
def get_settings() -> Settings:
    return Settings()
