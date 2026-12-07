"""Сохранение загружаемых файлов в MEDIA_DIR."""

from __future__ import annotations

import logging
import re
import uuid
from dataclasses import dataclass
from pathlib import Path

import aiofiles
from fastapi import HTTPException, UploadFile, status

from app.core.config import settings
from app.db.enums import MediaType

logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = {
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".gif",
    ".mp4",
    ".mov",
    ".webm",
    ".m4v",
    ".pdf",
    ".zip",
    ".rar",
    ".7z",
    ".doc",
    ".docx",
    ".xls",
    ".xlsx",
    ".ppt",
    ".pptx",
    ".txt",
    ".fig",
    ".psd",
    ".ai",
    ".sketch",
    ".svg",
}

MIME_EXTENSIONS = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "video/mp4": ".mp4",
    "video/quicktime": ".mov",
    "video/webm": ".webm",
    "application/pdf": ".pdf",
    "application/zip": ".zip",
}

SAFE_NAME = re.compile(r"[^A-Za-zА-Яа-я0-9._ -]+")


@dataclass(slots=True)
class SavedUpload:
    relative_path: str
    absolute_path: Path
    media_type: MediaType
    original_name: str
    size: int


def publications_dir() -> Path:
    path = Path(settings.media_dir) / "publications"
    path.mkdir(parents=True, exist_ok=True)
    return path


def _pick_extension(filename: str | None, content_type: str | None) -> str:
    suffix = Path(filename or "").suffix.lower()
    if suffix in ALLOWED_EXTENSIONS:
        return suffix
    mapped = MIME_EXTENSIONS.get((content_type or "").lower())
    return mapped or ".bin"


def _detect_media_type(extension: str, content_type: str | None) -> MediaType:
    content_type = (content_type or "").lower()
    if extension in {".jpg", ".jpeg", ".png", ".webp"} and content_type.startswith("image/"):
        return MediaType.PHOTO
    if extension in {".mp4", ".mov", ".webm", ".m4v"} and content_type.startswith("video/"):
        return MediaType.VIDEO
    return MediaType.DOCUMENT


async def save_upload(upload: UploadFile) -> SavedUpload:
    filename = upload.filename or "file"
    content_type = upload.content_type
    extension = _pick_extension(filename, content_type)
    safe_stem = SAFE_NAME.sub("_", Path(filename).stem)[:60].strip() or "file"
    unique_name = f"{uuid.uuid4().hex}_{safe_stem}{extension}"
    destination = publications_dir() / unique_name

    size = 0
    limit = settings.max_upload_bytes
    try:
        async with aiofiles.open(destination, "wb") as handle:
            while True:
                chunk = await upload.read(1024 * 1024)
                if not chunk:
                    break
                size += len(chunk)
                if size > limit:
                    raise HTTPException(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        detail=f"Файл больше {settings.max_upload_mb} MB",
                    )
                await handle.write(chunk)
    except HTTPException:
        destination.unlink(missing_ok=True)
        raise
    except Exception as exc:
        destination.unlink(missing_ok=True)
        logger.exception("Не удалось сохранить файл публикации")
        raise HTTPException(status_code=500, detail="Не удалось сохранить файл") from exc
    finally:
        await upload.close()

    if size == 0:
        destination.unlink(missing_ok=True)
        raise HTTPException(status_code=422, detail="Загруженный файл пуст")

    return SavedUpload(
        relative_path=f"publications/{unique_name}",
        absolute_path=destination,
        media_type=_detect_media_type(extension, content_type),
        original_name=Path(filename).name,
        size=size,
    )


def delete_saved_file(relative_path: str | None) -> None:
    if not relative_path:
        return
    target = Path(settings.media_dir) / relative_path
    try:
        target.unlink(missing_ok=True)
    except OSError:
        logger.warning("Не удалось удалить файл %s", target, exc_info=True)
