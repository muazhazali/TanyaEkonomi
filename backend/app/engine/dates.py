from __future__ import annotations

import calendar
import re
from dataclasses import dataclass
from datetime import date, timedelta

MONTHS = {
    "jan": 1,
    "january": 1,
    "januari": 1,
    "feb": 2,
    "february": 2,
    "februari": 2,
    "mar": 3,
    "march": 3,
    "mac": 3,
    "apr": 4,
    "april": 4,
    "may": 5,
    "mei": 5,
    "jun": 6,
    "june": 6,
    "jul": 7,
    "july": 7,
    "julai": 7,
    "aug": 8,
    "august": 8,
    "ogos": 8,
    "sep": 9,
    "sept": 9,
    "september": 9,
    "oct": 10,
    "october": 10,
    "okt": 10,
    "oktober": 10,
    "nov": 11,
    "november": 11,
    "dec": 12,
    "december": 12,
    "dis": 12,
    "desember": 12,
}

WORD_NUMBERS = {
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
    "seven": 7,
    "eight": 8,
    "nine": 9,
    "ten": 10,
    "satu": 1,
    "dua": 2,
    "tiga": 3,
    "empat": 4,
    "lima": 5,
    "enam": 6,
    "tujuh": 7,
    "lapan": 8,
    "sembilan": 9,
    "sepuluh": 10,
}


@dataclass
class ExtractedRange:
    start: str | None
    end: str | None
    label: dict[str, str]
    explicit: bool
    years: list[int]
    relative: str | None = None


def _iso(year: int, month: int, day: int) -> str:
    return f"{year:04d}-{month:02d}-{day:02d}"


def _last_day(year: int, month: int) -> int:
    return calendar.monthrange(year, month)[1]


def _year_range(year: int) -> tuple[str, str]:
    return _iso(year, 1, 1), _iso(year, 12, 31)


def _month_range(year: int, month: int) -> tuple[str, str]:
    return _iso(year, month, 1), _iso(year, month, _last_day(year, month))


def _quarter_range(year: int, quarter: int) -> tuple[str, str]:
    start_month = (quarter - 1) * 3 + 1
    end_month = start_month + 2
    return _iso(year, start_month, 1), _iso(year, end_month, _last_day(year, end_month))


def _parse_count(text: str) -> int | None:
    match = re.search(r"\b(\d{1,2})\b", text)
    if match:
        return int(match.group(1))
    for word, value in WORD_NUMBERS.items():
        if re.search(rf"\b{word}\b", text):
            return value
    return None


def extract_range(
    input_text: str,
    frequency: str,
    now: date | None = None,
) -> ExtractedRange:
    text = re.sub(
        r"\s+", " ", input_text.lower().replace("–", "-").replace("—", "-")
    ).strip()
    years = [int(match) for match in re.findall(r"\b((?:19|20)\d{2})\b", text)]
    today = now or date.today()
    current_year, current_month, current_day = today.year, today.month, today.day

    complete = re.search(r"\b(complete|completed|full|penuh|lengkap)\b", text) is not None
    last_count = re.search(
        r"\b(?:last|past|previous|terakhir|lepas|kebelakangan)\s+([\w-]+)\s+(?:complete|completed|full|penuh|lengkap\s+)?(years?|tahun|months?|bulan)\b",
        text,
    )
    if last_count:
        count = _parse_count(last_count.group(1)) or 1
        unit = last_count.group(2)
        if unit.startswith("month") or unit.startswith("bulan"):
            end = date(current_year, current_month, current_day)
            start = end - timedelta(days=0)
            month_index = current_month - 1 - count
            year_offset, month_offset = divmod(month_index, 12)
            start = date(current_year + year_offset, month_offset + 1, current_day)
            start_iso = _iso(start.year, start.month, start.day)
            end_iso = _iso(end.year, end.month, end.day)
            return ExtractedRange(
                start_iso,
                end_iso,
                {
                    "en": f"{count} months to {end_iso}",
                    "ms": f"{count} bulan hingga {end_iso}",
                },
                True,
                [],
                "last_n_months",
            )
        if complete:
            end_year = current_year - 1
            start_year = end_year - count + 1
            return ExtractedRange(
                _iso(start_year, 1, 1),
                _iso(end_year, 12, 31),
                {
                    "en": f"{count} complete calendar years ({start_year}–{end_year})",
                    "ms": f"{count} tahun kalendar penuh ({start_year}–{end_year})",
                },
                True,
                [start_year, end_year],
                "last_n_complete",
            )
        start_year = current_year - count + 1
        return ExtractedRange(
            _iso(start_year, 1, 1),
            _iso(current_year, 12, 31),
            {
                "en": f"last {count} years ({start_year}–{current_year})",
                "ms": f"{count} tahun terakhir ({start_year}–{current_year})",
            },
            True,
            [start_year, current_year],
            "last_n",
        )

    if re.search(r"\b(last year|previous year|tahun lepas|tahun sebelumnya)\b", text):
        year = current_year - 1
        start, end = _year_range(year)
        return ExtractedRange(start, end, {"en": str(year), "ms": str(year)}, True, [year], "last_year")

    if re.search(r"\b(this year|current year|tahun ini|tahun semasa)\b", text):
        return ExtractedRange(
            _iso(current_year, 1, 1),
            _iso(current_year, current_month, current_day),
            {"en": str(current_year), "ms": str(current_year)},
            True,
            [current_year],
            "this_year",
        )

    quarter = re.search(r"\bq([1-4])\s*((?:19|20)\d{2})\b", text)
    bm_quarter = re.search(
        r"\bsuku\s+(pertama|kedua|ketiga|keempat)\s+((?:19|20)\d{2})\b", text
    )
    if quarter or bm_quarter:
        quarter_number = (
            int(quarter.group(1))
            if quarter
            else {"pertama": 1, "kedua": 2, "ketiga": 3, "keempat": 4}[bm_quarter.group(1)]
        )
        year = int(quarter.group(2) if quarter else bm_quarter.group(2))
        start, end = _quarter_range(year, quarter_number)
        return ExtractedRange(
            start,
            end,
            {"en": f"Q{quarter_number} {year}", "ms": f"Suku {quarter_number} {year}"},
            True,
            [year],
        )

    month_match = re.search(
        r"\b(jan(?:uary|uari)?|feb(?:ruary|ruari)?|mar(?:ch|ac)?|apr(?:il)?|may|mei|jun(?:e)?|jul(?:y|ai)?|aug(?:ust)?|ogos|sep(?:t(?:ember)?)?|oct(?:ober)?|okt(?:ober)?|nov(?:ember)?|dec(?:ember)?|dis(?:ember)?)\s+((?:19|20)\d{2})\b",
        text,
    )
    if month_match:
        month = MONTHS[month_match.group(1)]
        year = int(month_match.group(2))
        start, end = _month_range(year, month)
        return ExtractedRange(
            start,
            end,
            {"en": f"{month_match.group(1)} {year}", "ms": f"{month_match.group(1)} {year}"},
            True,
            [year],
        )

    range_match = re.search(
        r"\b((?:19|20)\d{2})\s*(?:-|to|until|through|hingga|sehingga|and|dan)\s*((?:19|20)\d{2})\b",
        text,
    )
    if range_match:
        first = int(range_match.group(1))
        second = int(range_match.group(2))
        low, high = min(first, second), max(first, second)
        return ExtractedRange(
            _iso(low, 1, 1),
            _iso(high, 12, 31),
            {"en": f"{low}–{high}", "ms": f"{low}–{high}"},
            True,
            [first, second],
        )

    if years:
        sorted_years = sorted(set(years))
        has_since = re.search(r"\b(since|sejak|from|dari|starting)\b", text) is not None
        has_as_of = re.search(r"\b(as of|setakat|sehingga)\b", text) is not None
        if len(sorted_years) >= 2:
            low, high = sorted_years[0], sorted_years[-1]
            return ExtractedRange(
                _iso(low, 1, 1),
                _iso(high, 12, 31),
                {"en": f"{low}–{high}", "ms": f"{low}–{high}"},
                True,
                sorted_years,
            )
        year = sorted_years[0]
        if has_since:
            return ExtractedRange(
                _iso(year, 1, 1),
                None,
                {"en": f"since {year}", "ms": f"sejak {year}"},
                True,
                [year],
            )
        if has_as_of:
            return ExtractedRange(
                None,
                _iso(year, 12, 31),
                {"en": f"up to {year}", "ms": f"hingga {year}"},
                True,
                [year],
            )
        start, end = _year_range(year)
        return ExtractedRange(start, end, {"en": str(year), "ms": str(year)}, True, [year])

    return ExtractedRange(
        None,
        None,
        {"en": "all periods", "ms": "semua tempoh"},
        False,
        [],
    )
