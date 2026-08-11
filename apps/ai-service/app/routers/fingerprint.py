from __future__ import annotations

import logging
import shutil
import tempfile
from pathlib import Path

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.schemas import (
    FingerprintCompareRequest,
    FingerprintCompareResponse,
    FingerprintResponse,
)
from app.services.fingerprint import (
    FingerprintError,
    compute_fingerprint,
    is_match,
    parse_raw,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/internal/v1", tags=["fingerprint"])


@router.post("/fingerprint", response_model=FingerprintResponse)
async def fingerprint_upload(
    file: UploadFile = File(...),
    length_seconds: int = Form(default=120),
) -> FingerprintResponse:
    suffix = Path(file.filename or "audio.bin").suffix or ".bin"
    tmp_dir = Path(tempfile.mkdtemp(prefix="himra-fp-"))
    tmp_path = tmp_dir / f"upload{suffix}"
    try:
        content = await file.read()
        if not content:
            raise HTTPException(status_code=400, detail="Fichier audio vide")
        tmp_path.write_bytes(content)
        result = compute_fingerprint(tmp_path, length_seconds=length_seconds)
        return FingerprintResponse(
            duration=result.duration,
            fingerprint=result.fingerprint,
            fingerprint_raw=result.fingerprint_raw,
        )
    except FingerprintError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:  # noqa: BLE001
        logger.exception("Fingerprint failed")
        raise HTTPException(status_code=500, detail=f"Empreinte impossible: {exc}") from exc
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


@router.post("/fingerprint/compare", response_model=FingerprintCompareResponse)
def fingerprint_compare(payload: FingerprintCompareRequest) -> FingerprintCompareResponse:
    matched, score = is_match(
        duration_a=payload.duration_a,
        raw_a=parse_raw(payload.fingerprint_raw_a),
        fingerprint_a=payload.fingerprint_a,
        duration_b=payload.duration_b,
        raw_b=parse_raw(payload.fingerprint_raw_b),
        fingerprint_b=payload.fingerprint_b,
        threshold=payload.threshold,
    )
    return FingerprintCompareResponse(matched=matched, score=score)
