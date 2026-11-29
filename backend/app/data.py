from __future__ import annotations

import csv
import json
from functools import lru_cache
from pathlib import Path
from typing import Any

from .config import DATA_DIR
from .format import format_observation_date
from .registry import get_dataset

NUMERIC_COLUMNS: dict[str, set[str]] = {
    "opr_decisions": {"opr", "corridor_ceiling", "corridor_floor"},
    "federal_finance_annual": {"item_level", "value"},
    "payment_channels_monthly": {"channel_level", "volume", "value"},
    "external_reserves_monthly": {"item_level", "value"},
    "kijang_emas_monthly": {
        "selling_end_of_period",
        "selling_average",
        "buying_end_of_period",
        "buying_average",
    },
    "srr_decisions": {
        "srr",
        "liquidity_ratio",
        "liquidity_ratio_upper",
        "primary_liquidity_ratio",
    },
    "monetary_aggregates_monthly": {"value"},
    "exchangerates": set(),
}


def _number(raw: str | None) -> float | None:
    if raw is None or raw == "":
        return None
    try:
        value = float(raw)
    except ValueError:
        return None
    return value if value == value and value not in (float("inf"), float("-inf")) else None


@lru_cache(maxsize=1)
def get_manifest() -> dict[str, Any]:
    path = DATA_DIR / "manifest.json"
    with path.open(encoding="utf-8-sig") as handle:
        return json.load(handle)


def get_manifest_dataset(dataset_id: str) -> dict[str, Any] | None:
    return get_manifest().get("datasets", {}).get(dataset_id)


def _snapshot_path(entry: dict[str, Any]) -> Path:
    return DATA_DIR / "snapshots" / entry["file"]


@lru_cache(maxsize=32)
def get_rows(dataset_id: str) -> tuple[dict[str, Any], ...]:
    entry = get_manifest_dataset(dataset_id)
    if entry is None:
        raise RuntimeError(f"Dataset is not in the snapshot manifest: {dataset_id}")
    path = _snapshot_path(entry)
    with path.open(encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if reader.fieldnames is None or "date" not in reader.fieldnames:
            raise RuntimeError(f"Snapshot {entry['file']} has no date column")

        if dataset_id == "exchangerates":
            dataset = get_dataset(dataset_id)
            currencies = [measure["name"] for measure in (dataset or {}).get("measures", [])]
            rows: list[dict[str, Any]] = []
            for raw in reader:
                for currency in currencies:
                    value = _number(raw.get(currency))
                    if value is None:
                        continue
                    rows.append(
                        {
                            "date": raw["date"],
                            "indicator": raw.get("indicator", ""),
                            "currency": currency,
                            "value": value,
                        }
                    )
            return tuple(rows)

        numeric = NUMERIC_COLUMNS.get(dataset_id, set())
        rows = []
        for raw in reader:
            row: dict[str, Any] = {"date": raw.get("date", "")}
            for column, value in raw.items():
                if column == "date" or column is None:
                    continue
                row[column] = _number(value) if column in numeric else value
            rows.append(row)
        return tuple(rows)


def get_series_observations(
    dataset_id: str, series: dict[str, Any]
) -> tuple[list[dict[str, Any]], int]:
    rows = get_rows(dataset_id)
    filters = series.get("filters", {})
    value_column = "value" if dataset_id == "exchangerates" else series["measure"]
    missing = 0
    by_date: dict[str, dict[str, Any]] = {}
    for row in rows:
        if any(str(row.get(key)) != str(value) for key, value in filters.items()):
            continue
        if dataset_id == "exchangerates" and row.get("currency") != series["measure"]:
            continue
        raw_value = row.get(value_column)
        value = raw_value if isinstance(raw_value, (int, float)) else _number(raw_value)
        if value is None:
            missing += 1
            continue
        adjusted = float(value) * float(series.get("displayMultiplier", 1))
        by_date[row["date"]] = {
            "date": row["date"],
            "value": adjusted,
            "raw": row,
        }
    return [by_date[key] for key in sorted(by_date)], missing


def get_coverage(dataset_id: str) -> dict[str, Any]:
    rows = get_rows(dataset_id)
    if not rows:
        return {
            "start": None,
            "end": None,
            "label": {"en": "Not available", "ms": "Tiada"},
        }
    dates = [row["date"] for row in rows]
    start = min(dates)
    end = max(dates)
    frequency = (get_dataset(dataset_id) or {}).get("frequency", "daily")
    return {
        "start": start,
        "end": end,
        "label": {
            "en": f"{format_observation_date(start, frequency, 'en')} to {format_observation_date(end, frequency, 'en')}",
            "ms": f"{format_observation_date(start, frequency, 'ms')} hingga {format_observation_date(end, frequency, 'ms')}",
        },
    }


@lru_cache(maxsize=1)
def get_snapshot_info() -> dict[str, Any]:
    manifest = get_manifest()
    latest: str | None = None
    latest_as_of: str | None = None
    for dataset_id, entry in manifest.get("datasets", {}).items():
        as_of = entry.get("metadata", {}).get("data_as_of")
        if as_of and (latest_as_of is None or as_of > latest_as_of):
            latest_as_of = as_of
        try:
            for row in get_rows(dataset_id):
                if latest is None or row["date"] > latest:
                    latest = row["date"]
        except Exception:
            continue
    return {
        "snapshot_id": manifest["snapshot_id"],
        "generated_at": manifest["generated_at"],
        "dataset_count": len(manifest.get("datasets", {})),
        "data_as_of": latest_as_of,
        "latest_observation": latest,
        "manifest": manifest,
    }


def get_source_ref(dataset_id: str) -> dict[str, Any]:
    dataset = get_dataset(dataset_id)
    entry = get_manifest_dataset(dataset_id)
    if dataset is None or entry is None:
        raise RuntimeError(f"Unknown dataset source: {dataset_id}")
    snapshot = get_snapshot_info()
    as_of = entry.get("metadata", {}).get("data_as_of") or entry.get("metadata", {}).get("last_obs")
    return {
        "dataset_id": dataset["id"],
        "title": dataset["title"],
        "source": "Bank Negara Malaysia",
        "url": dataset["catalogueUrl"],
        "terms_url": dataset["termsUrl"],
        "data_as_of": as_of,
        "last_updated": entry.get("metadata", {}).get("last_updated"),
        "snapshot_id": snapshot["snapshot_id"],
        "citation": {
            "en": f"Bank Negara Malaysia. {dataset['title']['en']}. data.bnm.gov.my. TanyaEkonomi snapshot {snapshot['snapshot_id']}.",
            "ms": f"Bank Negara Malaysia. {dataset['title']['ms']}. data.bnm.gov.my. Snapshot TanyaEkonomi {snapshot['snapshot_id']}.",
        },
    }


def clear_cache() -> None:
    get_manifest.cache_clear()
    get_rows.cache_clear()
    get_snapshot_info.cache_clear()
