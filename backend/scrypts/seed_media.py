import math
import os
import struct
import wave
import zlib
from pathlib import Path
from typing import Mapping, Sequence

from src.config import settings


COMMONS_API_URL = "https://commons.wikimedia.org/w/api.php"

COMMONS_IMAGE_QUERIES = {
    "amur-tiger": "Amur tiger photo",
    "brown-bear": "brown bear photo",
    "wolf": "gray wolf photo",
    "lynx": "Eurasian lynx photo",
    "snowy-owl": "snowy owl photo",
    "moose": "moose photo",
    "lion": "lion photo",
    "giraffe": "giraffe photo",
    "elephant": "elephant photo",
    "zebra": "zebra photo",
    "penguin": "penguin photo",
    "flamingo": "flamingo photo",
    "capybara": "capybara photo",
    "orangutan": "orangutan photo",
    "kangaroo": "kangaroo photo",
    "panda": "giant panda photo",
}

COMMONS_AUDIO_QUERIES = {
    "amur-tiger": "tiger sound",
    "brown-bear": "bear sound",
    "wolf": "wolf howl",
    "lynx": "lynx sound",
    "snowy-owl": "snowy owl call",
    "moose": "moose call",
    "lion": "lion roar",
    "giraffe": "giraffe sound",
    "elephant": "elephant trumpet",
    "zebra": "zebra sound",
    "penguin": "penguin call",
    "flamingo": "flamingo call",
    "capybara": "capybara sound",
    "orangutan": "orangutan call",
    "kangaroo": "kangaroo sound",
    "panda": "panda sound",
}

ANIMAL_PALETTES = {
    "amur-tiger": ((201, 111, 41), (35, 42, 33), (232, 208, 154)),
    "brown-bear": ((112, 76, 48), (54, 40, 31), (176, 142, 100)),
    "wolf": ((126, 133, 134), (46, 55, 58), (212, 219, 218)),
    "lynx": ((177, 132, 78), (62, 53, 44), (229, 197, 154)),
    "snowy-owl": ((231, 236, 235), (68, 77, 83), (170, 190, 202)),
    "moose": ((106, 78, 45), (44, 36, 30), (194, 170, 116)),
    "lion": ((190, 133, 56), (81, 58, 35), (231, 185, 104)),
    "giraffe": ((213, 169, 91), (128, 81, 43), (239, 213, 154)),
    "elephant": ((137, 139, 135), (70, 72, 70), (203, 204, 198)),
    "zebra": ((234, 232, 222), (28, 31, 32), (170, 172, 165)),
    "penguin": ((40, 47, 53), (238, 238, 222), (241, 173, 63)),
    "flamingo": ((231, 127, 149), (130, 57, 84), (253, 205, 208)),
    "capybara": ((153, 108, 65), (69, 52, 39), (212, 177, 124)),
    "orangutan": ((181, 90, 38), (79, 47, 33), (226, 146, 77)),
    "kangaroo": ((180, 129, 74), (80, 58, 42), (223, 182, 126)),
    "panda": ((235, 235, 224), (32, 35, 34), (152, 178, 128)),
}

ZOO_PALETTES = [
    ((57, 105, 86), (187, 207, 171), (129, 86, 55)),
    ((64, 92, 123), (190, 211, 225), (100, 119, 70)),
    ((68, 114, 89), (210, 198, 161), (145, 93, 58)),
    ((91, 94, 105), (201, 203, 191), (137, 102, 78)),
    ((86, 119, 103), (220, 207, 172), (160, 93, 72)),
    ((83, 104, 123), (209, 216, 218), (121, 92, 74)),
    ((69, 91, 118), (190, 206, 220), (153, 132, 96)),
    ((80, 117, 99), (213, 204, 168), (123, 98, 72)),
    ((73, 119, 129), (216, 210, 179), (174, 116, 79)),
    ((55, 111, 119), (193, 221, 213), (142, 98, 70)),
]


def ensure_seed_media(kind_specs: Mapping[str, Mapping], zoo_specs: Sequence[Mapping]) -> None:
    settings.ANIMAL_ICONS_PATH.mkdir(parents=True, exist_ok=True)
    settings.ZOO_ICONS_PATH.mkdir(parents=True, exist_ok=True)
    settings.PHOTOS_STORAGE_PATH.mkdir(parents=True, exist_ok=True)
    settings.QUIZ_ICONS_PATH.mkdir(parents=True, exist_ok=True)
    settings.CHARACTERISTIC_ICONS_PATH.mkdir(parents=True, exist_ok=True)
    settings.AUDIO_FILES_PATH.mkdir(parents=True, exist_ok=True)

    allow_downloads = os.getenv("LEOGID_DOWNLOAD_SEED_MEDIA") == "1"

    for idx, (kind_name, spec) in enumerate(kind_specs.items()):
        slug = spec["slug"]
        animal_path = settings.ANIMAL_ICONS_PATH / f"animal_{slug}.png"
        quiz_path = settings.QUIZ_ICONS_PATH / f"quiz_{slug}.png"
        audio_mp3_path = settings.AUDIO_FILES_PATH / f"{slug}_guide.mp3"
        audio_wav_path = settings.AUDIO_FILES_PATH / f"{slug}_guide.wav"

        if allow_downloads:
            _try_download_commons_media(COMMONS_IMAGE_QUERIES.get(slug, f"{kind_name} animal photo"), animal_path)

        if not animal_path.exists():
            _write_animal_png(animal_path, slug, idx)

        if not quiz_path.exists():
            _write_animal_png(quiz_path, slug, idx, compact=True)

        if not audio_mp3_path.exists() and not audio_wav_path.exists():
            _write_guide_wav(audio_wav_path, idx)

    for idx, zoo in enumerate(zoo_specs):
        icon_path = settings.ZOO_ICONS_PATH / f"zoo_{zoo['slug']}.png"
        gallery_1 = settings.PHOTOS_STORAGE_PATH / f"zoo_{zoo['slug']}_gallery_1.png"
        gallery_2 = settings.PHOTOS_STORAGE_PATH / f"zoo_{zoo['slug']}_gallery_2.png"

        if not icon_path.exists():
            _write_zoo_png(icon_path, idx, 260, 170)
        if not gallery_1.exists():
            _write_zoo_png(gallery_1, idx, 320, 210)
        if not gallery_2.exists():
            _write_zoo_png(gallery_2, idx + 3, 320, 210, evening=True)

    characteristic_palettes = {
        "weight.png": ((118, 101, 84), (219, 213, 198), (70, 88, 83)),
        "height.png": ((66, 111, 134), (211, 224, 226), (93, 137, 94)),
        "speed.png": ((183, 97, 67), (237, 209, 175), (69, 77, 90)),
        "lifespan.png": ((104, 94, 148), (221, 214, 232), (99, 128, 102)),
    }

    for filename, palette in characteristic_palettes.items():
        path = settings.CHARACTERISTIC_ICONS_PATH / filename
        if not path.exists():
            _write_icon_png(path, palette)


def _try_download_commons_media(query: str, destination: Path) -> bool:
    try:
        import requests

        response = requests.get(
            COMMONS_API_URL,
            params={
                "action": "query",
                "format": "json",
                "generator": "search",
                "gsrsearch": f"{query} filetype:bitmap",
                "gsrnamespace": "6",
                "gsrlimit": "8",
                "prop": "imageinfo",
                "iiprop": "url|mime",
            },
            timeout=8,
        )
        response.raise_for_status()
        pages = response.json().get("query", {}).get("pages", {})
        for page in pages.values():
            info = page.get("imageinfo", [{}])[0]
            url = info.get("url")
            mime = info.get("mime", "")
            if not url or not mime.startswith("image/"):
                continue
            media = requests.get(url, timeout=15)
            media.raise_for_status()
            if media.headers.get("content-type", "").startswith("image/"):
                destination.write_bytes(media.content)
                return True
    except Exception:
        return False

    return False


def _write_png(path: Path, width: int, height: int, pixels: bytearray) -> None:
    def chunk(name: bytes, payload: bytes) -> bytes:
        return (
            struct.pack(">I", len(payload))
            + name
            + payload
            + struct.pack(">I", zlib.crc32(name + payload) & 0xFFFFFFFF)
        )

    raw = bytearray()
    stride = width * 3
    for y in range(height):
        raw.append(0)
        start = y * stride
        raw.extend(pixels[start:start + stride])

    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(bytes(raw), 6))
        + chunk(b"IEND", b"")
    )
    path.write_bytes(png)


def _mix(a: tuple[int, int, int], b: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    t = max(0.0, min(1.0, t))
    return tuple(int(a[i] * (1 - t) + b[i] * t) for i in range(3))


def _put_pixel(pixels: bytearray, width: int, height: int, x: int, y: int, color: tuple[int, int, int]) -> None:
    if 0 <= x < width and 0 <= y < height:
        idx = (y * width + x) * 3
        pixels[idx:idx + 3] = bytes(color)


def _ellipse_mask(x: float, y: float, cx: float, cy: float, rx: float, ry: float) -> float:
    return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2


def _write_animal_png(path: Path, slug: str, seed: int, compact: bool = False) -> None:
    if os.getenv("LEOGID_DETAILED_SEED_MEDIA") != "1":
        primary, dark, light = ANIMAL_PALETTES.get(slug, ((160, 120, 80), (45, 45, 45), (220, 210, 180)))
        _write_icon_png(path, (primary, light, dark))
        return

    width, height = (320, 220) if compact else (420, 280)
    primary, dark, light = ANIMAL_PALETTES.get(slug, ((160, 120, 80), (45, 45, 45), (220, 210, 180)))
    pixels = bytearray(width * height * 3)

    for y in range(height):
        for x in range(width):
            sky = _mix((182, 211, 222), (235, 228, 199), y / height)
            noise = ((x * 17 + y * 31 + seed * 43) % 23) - 11
            color = tuple(max(0, min(255, c + noise)) for c in sky)
            if y > height * 0.58:
                color = _mix((89, 123, 80), (196, 177, 118), (y - height * 0.58) / (height * 0.42))
            pixels[(y * width + x) * 3:(y * width + x) * 3 + 3] = bytes(color)

    cx = width * 0.5
    cy = height * 0.56
    body_rx = width * 0.28
    body_ry = height * 0.17
    head_rx = width * 0.12
    head_ry = height * 0.12

    for y in range(height):
        for x in range(width):
            body = _ellipse_mask(x, y, cx, cy, body_rx, body_ry)
            head = _ellipse_mask(x, y, cx + width * 0.22, cy - height * 0.08, head_rx, head_ry)
            if body <= 1 or head <= 1:
                shade = 1 - min(body, head, 1) * 0.35
                base = _mix(primary, light, 0.15 + 0.2 * math.sin((x + seed * 7) / 29))
                color = tuple(max(0, min(255, int(c * shade))) for c in base)
                _put_pixel(pixels, width, height, x, y, color)

            if slug in {"amur-tiger", "zebra", "giraffe"} and body <= 1:
                stripe = int((x + y * 0.55 + seed * 11) / 34) % 3 == 0
                if stripe:
                    _put_pixel(pixels, width, height, x, y, dark)

            if slug in {"snowy-owl", "flamingo", "penguin"} and head <= 1:
                if abs(x - (cx + width * 0.22)) < width * 0.025 and y > cy - height * 0.08:
                    _put_pixel(pixels, width, height, x, y, dark)

    eye_x = int(cx + width * 0.26)
    eye_y = int(cy - height * 0.1)
    for dy in range(-4, 5):
        for dx in range(-4, 5):
            if dx * dx + dy * dy <= 16:
                _put_pixel(pixels, width, height, eye_x + dx, eye_y + dy, (20, 22, 22))

    _write_png(path, width, height, pixels)


def _write_zoo_png(path: Path, seed: int, width: int, height: int, evening: bool = False) -> None:
    if os.getenv("LEOGID_DETAILED_SEED_MEDIA") != "1":
        palette = ZOO_PALETTES[seed % len(ZOO_PALETTES)]
        _write_icon_png(path, palette)
        return

    palette = ZOO_PALETTES[seed % len(ZOO_PALETTES)]
    sky_a, sky_b, earth = palette
    if evening:
        sky_a = _mix(sky_a, (184, 105, 94), 0.35)
        sky_b = _mix(sky_b, (236, 184, 137), 0.35)
    pixels = bytearray(width * height * 3)

    for y in range(height):
        for x in range(width):
            color = _mix(sky_b, sky_a, y / height)
            if y > height * 0.62:
                color = _mix(earth, (72, 108, 80), (x % 97) / 97)
            pixels[(y * width + x) * 3:(y * width + x) * 3 + 3] = bytes(color)

    fence_y = int(height * 0.67)
    for x in range(0, width, max(18, width // 36)):
        for y in range(fence_y - height // 8, fence_y + height // 10):
            for dx in range(4):
                _put_pixel(pixels, width, height, x + dx, y, (96, 71, 48))
    for rail in [fence_y - height // 16, fence_y + height // 30]:
        for x in range(width):
            for dy in range(4):
                _put_pixel(pixels, width, height, x, rail + dy, (112, 82, 55))

    gate_w = width // 5
    gate_h = height // 4
    gate_x = width // 2 - gate_w // 2
    gate_y = fence_y - gate_h
    for y in range(gate_y, gate_y + gate_h):
        for x in range(gate_x, gate_x + gate_w):
            border = x < gate_x + 8 or x > gate_x + gate_w - 8 or y < gate_y + 8
            if border or (x - gate_x) % 26 < 4:
                _put_pixel(pixels, width, height, x, y, (74, 61, 47))

    _write_png(path, width, height, pixels)


def _write_icon_png(path: Path, palette: tuple[tuple[int, int, int], tuple[int, int, int], tuple[int, int, int]]) -> None:
    width = height = 128
    primary, light, accent = palette
    pixels = bytearray(width * height * 3)
    for y in range(height):
        for x in range(width):
            color = _mix(light, primary, (x + y) / (width + height))
            if _ellipse_mask(x, y, 128, 128, 72, 72) <= 1:
                color = accent
            pixels[(y * width + x) * 3:(y * width + x) * 3 + 3] = bytes(color)
    _write_png(path, width, height, pixels)


def _write_guide_wav(path: Path, seed: int) -> None:
    sample_rate = 8000
    duration_seconds = 20

    with wave.open(str(path), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(sample_rate)
        total = sample_rate * duration_seconds
        wav.writeframes(b"\x00\x00" * total)
