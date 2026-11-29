from __future__ import annotations

import json
from functools import lru_cache
from typing import Any

from .config import DATA_DIR


@lru_cache(maxsize=1)
def load_registry() -> dict[str, Any]:
    path = DATA_DIR / "registry.json"
    with path.open(encoding="utf-8-sig") as handle:
        return json.load(handle)


@lru_cache(maxsize=1)
def datasets() -> tuple[dict[str, Any], ...]:
    return tuple(load_registry()["datasets"])


@lru_cache(maxsize=1)
def dataset_by_id() -> dict[str, dict[str, Any]]:
    return {dataset["id"]: dataset for dataset in datasets()}


@lru_cache(maxsize=1)
def series_by_key() -> dict[tuple[str, str], dict[str, Any]]:
    result: dict[tuple[str, str], dict[str, Any]] = {}
    for dataset in datasets():
        for series in dataset["series"]:
            result[(dataset["id"], series["id"])] = series
    return result


@lru_cache(maxsize=1)
def all_series() -> tuple[dict[str, Any], ...]:
    return tuple(series for dataset in datasets() for series in dataset["series"])


@lru_cache(maxsize=1)
def glossary() -> tuple[dict[str, Any], ...]:
    return tuple(load_registry()["glossary"])


@lru_cache(maxsize=1)
def glossary_by_id() -> dict[str, dict[str, Any]]:
    return {entry["id"]: entry for entry in glossary()}


@lru_cache(maxsize=1)
def units() -> dict[str, dict[str, Any]]:
    return load_registry()["units"]


def get_dataset(dataset_id: str) -> dict[str, Any] | None:
    return dataset_by_id().get(dataset_id)


def get_series(dataset_id: str, series_id: str) -> dict[str, Any] | None:
    return series_by_key().get((dataset_id, series_id))


def get_default_series(dataset: dict[str, Any]) -> dict[str, Any] | None:
    wanted = dataset.get("defaultSeriesId")
    for series in dataset["series"]:
        if series["id"] == wanted:
            return series
    for series in dataset["series"]:
        if series.get("default"):
            return series
    return dataset["series"][0] if dataset["series"] else None


def unit(unit_id: str) -> dict[str, Any]:
    return units()[unit_id]
