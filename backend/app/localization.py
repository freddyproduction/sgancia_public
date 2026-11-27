"""Small server-side adapter for localized transactional mail."""
from functools import lru_cache
import json
from pathlib import Path

_LOCALES = {"en", "es", "fr"}


@lru_cache(maxsize=3)
def _catalog(locale: str) -> dict[str, str]:
    if locale not in _LOCALES:
        return {}
    local = Path(__file__).resolve().parent / "locales" / f"{locale}.json"
    if not local.exists():
        local = Path(__file__).resolve().parents[2] / "frontend" / "src" / "locales" / f"{locale}.json"
    try:
        return json.loads(local.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


def translate(locale: str | None, source: str, **values: str) -> str:
    """Translate an application-owned message; preserve Italian fallback."""
    text = _catalog(locale or "").get(source, source)
    if values:
        return text.format_map(values)
    return text
