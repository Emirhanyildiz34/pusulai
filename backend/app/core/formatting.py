"""Shared display formatting and Turkey timezone helpers."""

from datetime import date, datetime, timedelta, timezone

# Turkey stays permanently on UTC+3 (no DST)
TR_TZ = timezone(timedelta(hours=3))


def tr_today() -> date:
    """Return current date in Turkey time (UTC+3)."""
    return datetime.now(TR_TZ).date()


def mask_full_name(full_name: str | None, fallback: str = "Gizli Kullanıcı") -> str:
    """Mask surname for public leaderboards: 'Emirhan Yıldız' -> 'Emirhan Y.'"""
    if not full_name:
        return fallback
    parts = full_name.strip().split()
    if not parts:
        return fallback
    if len(parts) == 1:
        return parts[0]
    first_names = " ".join(parts[:-1])
    last_initial = parts[-1][0].upper()
    return f"{first_names} {last_initial}."
