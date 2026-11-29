from __future__ import annotations

import re

from .text import includes_any, normalize

ADVICE = [
    "should i buy",
    "should i sell",
    "should i invest",
    "buy or sell",
    "investment advice",
    "financial advice",
    "personal advice",
    "predict",
    "prediction",
    "forecast",
    "will the opr",
    "will usd",
    "guaranteed return",
    "make me rich",
    "patutkah saya beli",
    "patutkah saya jual",
    "nasihat pelaburan",
    "nasihat kewangan",
    "ramalan",
    "jangkaan",
    "akan opr",
]

DISCOVER = [
    "what datasets",
    "which datasets",
    "what data do you have",
    "what data is available",
    "available datasets",
    "list datasets",
    "dataset about",
    "datasets about",
    "do you have data",
    "search dataset",
    "find dataset",
    "cari dataset",
    "senarai dataset",
    "set data apa",
    "data apa",
    "apakah dataset",
]

GLOSSARY = [
    "what is",
    "what are",
    "what does",
    "meaning of",
    "definition",
    "define",
    "explain",
    "maksud",
    "apakah",
    "terangkan",
    "definisi",
    "ertinya",
    "maksudnya",
]

LATEST = [
    "latest",
    "current",
    "currently",
    "now",
    "today",
    "as of",
    "terkini",
    "semasa",
    "kini",
    "sekarang",
    "setakat",
    "berapa",
    "how much",
    "what was",
    "what is the level",
    "value",
    "nilai",
    "level",
    "tahap",
]

TREND = [
    "trend",
    "history",
    "historical",
    "since",
    "over time",
    "time series",
    "chart",
    "graph",
    "plot",
    "carta",
    "graf",
    "sejak",
    "sejarah",
    "dari masa ke masa",
]

STATS = [
    "average",
    "mean",
    "median",
    "minimum",
    "maximum",
    "min",
    "max",
    "highest",
    "lowest",
    "statistics",
    "summary",
    "summarise",
    "summarize",
    "ringkasan",
    "purata",
    "tertinggi",
    "terendah",
    "statistik",
]

COMPARE = ["compare", "comparison", "versus", " vs ", "bandingkan", "perbandingan"]

LAST_CHANGE = [
    "last change",
    "last changed",
    "when did",
    "when was the last",
    "most recent change",
    "perubahan terakhir",
    "kali terakhir",
    "bila berubah",
    "bilakah berubah",
    "bila opr berubah",
]


def classify_intent(text: str) -> str:
    normalized = f" {normalize(text)} "
    if includes_any(normalized, ADVICE):
        return "unsupported"
    if includes_any(normalized, DISCOVER):
        return "discover"

    has_latest = includes_any(normalized, LATEST)
    has_trend = includes_any(normalized, TREND)
    has_stats = includes_any(normalized, STATS)
    has_compare = includes_any(normalized, COMPARE)
    has_last_change = includes_any(normalized, LAST_CHANGE)
    has_glossary = includes_any(normalized, GLOSSARY)
    has_year = re.search(r"\b(?:19|20)\d{2}\b", normalized) is not None
    has_bm_change = re.search(r"\bbila(kah)?\b.*\bberubah\b", normalized) is not None
    has_en_change = re.search(r"\bwhen\b.*\bchang(?:e|ed)\b", normalized) is not None

    if has_bm_change or has_en_change:
        return "last_change"
    if has_compare:
        return "compare"
    if has_last_change:
        return "last_change"
    if has_stats:
        return "stats"
    if has_trend:
        return "trend"
    if has_year:
        return "value_at"
    if has_latest:
        return "latest"
    if has_glossary:
        return "glossary"
    return "latest"


def is_refinement(text: str) -> bool:
    normalized = f" {normalize(text)} "
    return re.match(r"^\s*(and|what about|how about|dan|bagaimana dengan)\b", normalized) is not None or includes_any(
        normalized,
        [
            "since",
            "from",
            "between",
            "last",
            "average",
            "highest",
            "lowest",
            "latest",
            "current",
            "trend",
            "sejak",
            "dari",
            "antara",
            "purata",
            "tertinggi",
            "terendah",
            "terkini",
        ],
    )
