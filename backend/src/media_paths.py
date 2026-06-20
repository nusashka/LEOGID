from pathlib import Path, PurePosixPath


def media_relative_path(value: str, directory: str) -> str:
    """Вернуть путь относительно конкретной media-директории."""
    normalized = value.strip().replace("\\", "/").split("?", 1)[0].split("#", 1)[0]
    normalized = normalized.lstrip("/")
    marker = f"uploads/{directory.strip('/')}/"

    if marker in normalized:
        normalized = normalized.split(marker, 1)[1]
    elif normalized.startswith(f"{directory.strip('/')}/"):
        normalized = normalized[len(directory.strip('/')) + 1:]

    parts = PurePosixPath(normalized).parts
    if not parts or any(part in {"", ".", ".."} for part in parts):
        raise ValueError("Invalid media path")
    return "/".join(parts)


def stored_upload_path(directory: str, value: str) -> str:
    normalized = value.strip().replace("\\", "/").split("?", 1)[0].split("#", 1)[0]
    uploads_index = normalized.find("uploads/")
    if uploads_index >= 0:
        upload_path = normalized[uploads_index:].lstrip("/")
        parts = PurePosixPath(upload_path).parts
        if parts and not any(part in {"", ".", ".."} for part in parts):
            return "/".join(parts)
    return f"uploads/{directory.strip('/')}/{media_relative_path(value, directory)}"


def media_disk_path(storage_directory: Path, directory: str, value: str) -> Path:
    return storage_directory / media_relative_path(value, directory)


def media_filename(value: str, directory: str) -> str:
    return PurePosixPath(media_relative_path(value, directory)).name
