from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

from ..registry import datasets, get_default_series, glossary, get_series
from .text import has_any_word, normalize, phrase_score


@dataclass
class SeriesCandidate:
    dataset: dict[str, Any]
    series: dict[str, Any]
    score: float
    matched: str
    dataset_only: bool


def _dataset_score(text: str, dataset: dict[str, Any]) -> tuple[float, str]:
    best = 0.0
    matched = ""
    for alias in dataset.get("aliases", []):
        score = phrase_score(text, alias)
        if score > best:
            best, matched = score, alias
    for label in (dataset["title"]["en"], dataset["title"]["ms"]):
        score = phrase_score(text, label) * 0.7
        if score > best:
            best, matched = score, label
    for keyword in dataset.get("keywords", []):
        if has_any_word(text, [keyword]) and 0.35 > best:
            best, matched = 0.35, keyword
    return best, matched


def _series_score(
    text: str, dataset: dict[str, Any], series: dict[str, Any]
) -> tuple[float, str, float]:
    dataset_result, dataset_matched = _dataset_score(text, dataset)
    best_series = 0.0
    matched = dataset_matched
    for alias in series.get("aliases", []):
        score = phrase_score(text, alias) * 2.2
        if score > best_series:
            best_series, matched = score, alias
    for label in (series["label"]["en"], series["label"]["ms"]):
        score = phrase_score(text, label) * 0.9
        if score > best_series:
            best_series, matched = score, label
    for keyword in series.get("keywords", []):
        if has_any_word(text, [keyword]) and 0.45 > best_series:
            best_series, matched = 0.45, keyword
    return best_series + dataset_result * 0.45, matched, best_series


def resolve_series_candidates(input_text: str) -> list[SeriesCandidate]:
    text = normalize(input_text)
    candidates: list[SeriesCandidate] = []
    for dataset in datasets():
        if not dataset.get("queryable"):
            continue
        for series in dataset["series"]:
            score, matched, series_match = _series_score(text, dataset, series)
            if score <= 0.05:
                continue
            candidates.append(
                SeriesCandidate(
                    dataset=dataset,
                    series=series,
                    score=score,
                    matched=matched,
                    dataset_only=series_match < 0.2,
                )
            )
    return sorted(candidates, key=lambda candidate: candidate.score, reverse=True)


def resolve_dataset_candidates(input_text: str) -> list[dict[str, Any]]:
    text = normalize(input_text)
    result = []
    for dataset in datasets():
        score, matched = _dataset_score(text, dataset)
        if score > 0.05:
            result.append({"dataset": dataset, "score": score, "matched": matched})
    return sorted(result, key=lambda item: item["score"], reverse=True)


def resolve_glossary(input_text: str) -> list[dict[str, Any]]:
    text = normalize(input_text)
    matches = []
    for entry in glossary():
        score = max(
            phrase_score(text, entry["term"]["en"]) * 2,
            phrase_score(text, entry["term"]["ms"]) * 2,
        )
        for alias in entry.get("aliases", []):
            score = max(score, phrase_score(text, alias) * 2.1)
        if any(has_any_word(text, [related]) for related in entry.get("related", [])):
            score += 0.1
        if score > 0.05:
            matches.append({"entry": entry, "score": score})
    return sorted(matches, key=lambda item: item["score"], reverse=True)


def resolve_series(
    input_text: str, allow_dataset_default: bool = True
) -> dict[str, Any]:
    text = normalize(input_text)
    candidates = resolve_series_candidates(text)
    if not candidates:
        return {"status": "none", "candidates": []}
    top = candidates[0]
    distinct = [
        candidate
        for candidate in candidates
        if candidate.series["id"] != top.series["id"]
        or candidate.dataset["id"] != top.dataset["id"]
    ]
    second = distinct[0] if distinct else None

    if allow_dataset_default and top.dataset_only and len(top.dataset["series"]) > 1:
        fallback = get_default_series(top.dataset)
        if fallback:
            return {
                "status": "resolved",
                "primary": SeriesCandidate(
                    dataset=top.dataset,
                    series=fallback,
                    score=top.score,
                    matched=top.matched,
                    dataset_only=True,
                ),
                "candidates": candidates,
            }

    if second and second.score > 0.5 and top.score - second.score < 0.18:
        return {"status": "ambiguous", "candidates": candidates[:5]}

    if top.score < 0.32:
        return {"status": "none", "candidates": candidates[:5]}
    return {"status": "resolved", "primary": top, "candidates": candidates}


def split_comparison(input_text: str) -> tuple[str, str] | None:
    text = input_text.strip()
    explicit = re.search(
        r"\b(?:compare|bandingkan|contrast)\s+(.+?)\s+(?:with|against|and|dengan|dan|vs\.?|versus)\s+(.+)",
        text,
        re.IGNORECASE,
    )
    if explicit:
        return explicit.group(1), explicit.group(2)
    versus = re.search(r"\b(.+?)\s+(?:vs\.?|versus)\s+(.+)", text, re.IGNORECASE)
    if versus:
        return versus.group(1), versus.group(2)
    malay = re.search(r"\b(bandingkan)\s+(.+)", text, re.IGNORECASE)
    if malay:
        parts = re.split(r"\s+(?:dengan|dan)\s+", malay.group(2), maxsplit=1, flags=re.IGNORECASE)
        if len(parts) >= 2:
            return parts[0], parts[1]
    return None


def find_series_by_ref(dataset_id: str, series_id: str) -> dict[str, Any] | None:
    return get_series(dataset_id, series_id)
