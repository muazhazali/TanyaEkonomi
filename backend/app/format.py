from __future__ import annotations

from datetime import datetime
from typing import Any
from zoneinfo import ZoneInfo

from .registry import unit as registry_unit


def _fmt(value: float, min_digits: int, max_digits: int) -> str:
    return f"{value:,.{max_digits}f}" if min_digits == max_digits else f"{value:,.{max_digits}f}"


def _number(value: float, min_digits: int, max_digits: int) -> str:
    if min_digits == max_digits:
        return f"{value:,.{max_digits}f}"
    return f"{value:,.{max_digits}f}"


def _compact_currency(value: float, lang: str, precision: int) -> str:
    absolute = abs(value)
    sign = "-" if value < 0 else ""
    if absolute >= 1e12:
        return f"{sign}RM {_number(absolute / 1e12, 2, 2)} {'trilion' if lang == 'ms' else 'trillion'}"
    if absolute >= 1e9:
        return f"{sign}RM {_number(absolute / 1e9, 2, 2)} {'bilion' if lang == 'ms' else 'billion'}"
    if absolute >= 1e6:
        return f"{sign}RM {_number(absolute / 1e6, 2, 2)} {'juta' if lang == 'ms' else 'million'}"
    return f"{sign}RM {_number(absolute, precision, precision)}"


def format_value(
    value: float,
    unit: dict[str, Any],
    lang: str,
    series: dict[str, Any] | None = None,
    precision_override: int | None = None,
) -> str:
    precision = precision_override
    if precision is None:
        precision = (series or {}).get("precision", unit.get("precision", 2))
    fmt = unit.get("format", "number")
    if fmt == "rate":
        return f"{_number(value, precision, precision)}%"
    if fmt == "percentage_point":
        return f"{_number(value, precision, precision)} {'mp' if lang == 'ms' else 'pp'}"
    if fmt == "currency":
        return _compact_currency(value, lang, precision)
    if fmt == "fx":
        return _number(value, precision, precision)
    if fmt == "index":
        return _number(value, precision, precision)
    if abs(value) >= 1e9:
        return f"{_number(value / 1e9, 2, 2)} {'bilion' if lang == 'ms' else 'billion'}"
    if abs(value) >= 1e6:
        return f"{_number(value / 1e6, 2, 2)} {'juta' if lang == 'ms' else 'million'}"
    return _number(value, 0, 0)


def unit_label(unit: dict[str, Any], lang: str, series: dict[str, Any] | None = None) -> str:
    if series and series.get("unitLabel"):
        return series["unitLabel"][lang]
    return unit["label"][lang]


def format_observation_date(iso: str, frequency: str, lang: str) -> str:
    try:
        date = datetime.strptime(iso[:10], "%Y-%m-%d")
    except ValueError:
        return iso
    if frequency == "annual":
        return str(date.year)
    months_en = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
    ]
    months_ms = [
        "Jan",
        "Feb",
        "Mac",
        "Apr",
        "Mei",
        "Jun",
        "Jul",
        "Ogos",
        "Sep",
        "Okt",
        "Nov",
        "Dis",
    ]
    month = (months_ms if lang == "ms" else months_en)[date.month - 1]
    if frequency == "monthly":
        return f"{month} {date.year}"
    return f"{date.day} {month} {date.year}"


def format_timestamp(iso: str | None, lang: str) -> str:
    if not iso:
        return "Tidak tersedia" if lang == "ms" else "Not available"
    try:
        parsed = datetime.fromisoformat(iso.replace("Z", "+00:00"))
    except ValueError:
        return iso
    try:
        parsed = parsed.astimezone(ZoneInfo("Asia/Kuala_Lumpur"))
    except Exception:
        pass
    return parsed.strftime("%d %b %Y, %H:%M")


def format_basis_points(change: float) -> str:
    bps = round(change * 100)
    return f"{'+' if bps > 0 else ''}{bps} bps"


def format_percent_change(change: float) -> str:
    return f"{'+' if change > 0 else ''}{change:,.2f}%"


def format_date_range(start: str | None, end: str | None, frequency: str, lang: str) -> str:
    if not start and not end:
        return "semua tempoh" if lang == "ms" else "all periods"
    if start and end and start == end:
        return format_observation_date(start, frequency, lang)
    left = format_observation_date(start, frequency, lang) if start else "—"
    right = format_observation_date(end, frequency, lang) if end else "—"
    return f"{left} – {right}"


def unit_for(series: dict[str, Any]) -> dict[str, Any]:
    return registry_unit(series["unit"])
