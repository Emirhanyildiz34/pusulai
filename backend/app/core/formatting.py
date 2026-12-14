"""Shared display formatting helpers."""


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
