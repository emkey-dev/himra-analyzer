from __future__ import annotations

import logging
import shutil
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from uuid import uuid4

from app.config import Settings, get_settings
from app.services.preprocess import convert_to_wav_mono_16k
from app.services.storage import StorageClient

logger = logging.getLogger(__name__)


@contextmanager
def prepared_wav(
    *,
    analysis_id: str,
    bucket: str,
    object_key: str,
    sample_rate: int = 16000,
    settings: Settings | None = None,
) -> Iterator[Path]:
    """Download object from S3/MinIO, convert to mono WAV, cleanup afterwards."""
    cfg = settings or get_settings()
    work_root = Path(cfg.work_dir) / analysis_id / uuid4().hex
    work_root.mkdir(parents=True, exist_ok=True)

    source_name = Path(object_key).name or "source.audio"
    source_path = work_root / source_name
    wav_path = work_root / f"normalized_{sample_rate}.wav"

    try:
        storage = StorageClient(cfg)
        logger.info("Downloading s3://%s/%s for analysis %s", bucket, object_key, analysis_id)
        storage.download_object(bucket=bucket, object_key=object_key, destination=source_path)
        convert_to_wav_mono_16k(source_path, wav_path, sample_rate=sample_rate)
        yield wav_path
    finally:
        shutil.rmtree(work_root, ignore_errors=True)
