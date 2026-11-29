from __future__ import annotations

import re
import unicodedata

BM_MARKERS = {
    "apa",
    "apakah",
    "adakah",
    "berapa",
    "bilakah",
    "bila",
    "sejak",
    "hingga",
    "dari",
    "dan",
    "atau",
    "dengan",
    "untuk",
    "pada",
    "tahun",
    "bulan",
    "kadar",
    "harga",
    "hasil",
    "perbelanjaan",
    "rizab",
    "emas",
    "wang",
    "dasar",
    "semalaman",
    "terkini",
    "tunjukkan",
    "bandingkan",
    "maksud",
    "tidak",
    "ya",
    "ialah",
    "adalah",
    "purata",
    "tertinggi",
    "terendah",
    "perubahan",
    "sekarang",
    "kini",
    "data",
    "set",
    "mata",
}

EN_MARKERS = {
    "what",
    "when",
    "how",
    "since",
    "from",
    "to",
    "and",
    "or",
    "with",
    "for",
    "in",
    "year",
    "month",
    "rate",
    "price",
    "revenue",
    "expenditure",
    "reserves",
    "gold",
    "money",
    "policy",
    "overnight",
    "latest",
    "show",
    "compare",
    "meaning",
    "is",
    "the",
    "of",
    "did",
    "does",
    "last",
    "change",
    "average",
    "highest",
    "lowest",
    "current",
    "now",
    "data",
    "between",
}


def normalize(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", text)
    without_marks = "".join(char for char in decomposed if not unicodedata.combining(char))
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9%]+", " ", without_marks.lower())).strip()


def tokens(text: str) -> list[str]:
    return [token for token in normalize(text).split(" ") if token]


def detect_language(text: str) -> str:
    words = tokens(text)
    bm = sum(1 for word in words if word in BM_MARKERS)
    en = sum(1 for word in words if word in EN_MARKERS)
    if bm == en:
        return "ms" if re.search(
            r"\b(apa|apakah|berapa|bila|sejak|hingga|tahun|bulan|kadar|harga|rizab|emas|wang)\b",
            normalize(text),
        ) else "en"
    return "ms" if bm > en else "en"


def includes_any(text: str, phrases: list[str] | tuple[str, ...]) -> bool:
    return any(phrase in text for phrase in phrases)


def has_any_word(text: str, words: list[str] | tuple[str, ...]) -> bool:
    token_set = set(tokens(text))
    return any(word in token_set for word in words)


def phrase_score(text: str, phrase: str) -> float:
    normalized_text = f" {normalize(text)} "
    normalized_phrase = normalize(phrase)
    if not normalized_phrase:
        return 0.0
    if f" {normalized_phrase} " in normalized_text:
        return 1.0 + len(normalized_phrase.split(" ")) * 0.2
    phrase_tokens = [token for token in normalized_phrase.split(" ") if token]
    if not phrase_tokens:
        return 0.0
    text_tokens = set(tokens(text))
    matched = sum(1 for token in phrase_tokens if token in text_tokens)
    return (matched / len(phrase_tokens)) * 0.55
