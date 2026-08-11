from __future__ import annotations

from pathlib import Path

import boto3
from botocore.client import Config

from app.config import Settings


class StorageClient:
    def __init__(self, settings: Settings) -> None:
        self._bucket_default = settings.s3_bucket
        self._client = boto3.client(
            "s3",
            endpoint_url=settings.s3_endpoint,
            aws_access_key_id=settings.s3_access_key,
            aws_secret_access_key=settings.s3_secret_key,
            region_name=settings.s3_region,
            config=Config(s3={"addressing_style": "path" if settings.s3_force_path_style else "auto"}),
        )

    def download_object(self, *, bucket: str, object_key: str, destination: Path) -> None:
        destination.parent.mkdir(parents=True, exist_ok=True)
        self._client.download_file(bucket, object_key, str(destination))
