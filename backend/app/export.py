from __future__ import annotations

import csv
import io
from datetime import datetime, timezone
from typing import Any

from .config import MAX_EXPORT_BYTES, MAX_EXPORT_ROWS
from .data import get_manifest_dataset, get_series_observations, get_snapshot_info
from .format import unit_label
from .registry import get_dataset, get_series, unit as registry_unit
from .engine.query import QueryError


def _safe_text(value: str) -> str:
    if value and value[0] in "=+-@\t\r":
        return f"'{value}"
    return value


def build_export(plan: dict[str, Any]) -> tuple[bytes, str]:
    rows: list[list[Any]] = []
    header = [
        "dataset_id",
        "dataset_title",
        "series_id",
        "series_label",
        "date",
        "value",
        "unit",
        "source",
        "source_url",
        "terms_url",
        "snapshot_id",
        "as_of",
        "transformation",
    ]
    rows.append(header)
    snapshot = get_snapshot_info()
    for ref in plan["series"]:
        dataset = get_dataset(ref["dataset_id"])
        series = get_series(ref["dataset_id"], ref["series_id"])
        if dataset is None or series is None:
            raise QueryError(
                "unknown_series",
                {
                    "en": f'The series "{ref["series_id"]}" is not registered in dataset "{ref["dataset_id"]}".',
                    "ms": f'Siri "{ref["series_id"]}" tidak didaftarkan dalam set data "{ref["dataset_id"]}".',
                },
            )
        if not dataset.get("queryable"):
            raise QueryError(
                "not_queryable",
                {
                    "en": f"{dataset['title']['en']} is catalogued but not available for queries yet.",
                    "ms": f"{dataset['title']['ms']} telah dikatalogkan tetapi belum tersedia untuk pertanyaan.",
                },
            )
        manifest = get_manifest_dataset(ref["dataset_id"]) or {}
        as_of = manifest.get("metadata", {}).get("data_as_of") or ""
        observations, _ = get_series_observations(ref["dataset_id"], series)
        selected = [
            observation
            for observation in observations
            if (not plan.get("start_date") or observation["date"] >= plan["start_date"])
            and (not plan.get("end_date") or observation["date"] <= plan["end_date"])
        ]
        if len(rows) - 1 + len(selected) > MAX_EXPORT_ROWS:
            raise QueryError(
                "export_too_large",
                {
                    "en": f"The export would exceed {MAX_EXPORT_ROWS} rows. Narrow the period or choose one series.",
                    "ms": f"Eksport akan melebihi {MAX_EXPORT_ROWS} baris. Sempitkan tempoh atau pilih satu siri.",
                },
            )
        for observation in selected:
            rows.append(
                [
                    ref["dataset_id"],
                    _safe_text(dataset["title"]["en"]),
                    ref["series_id"],
                    _safe_text(series["label"]["en"]),
                    observation["date"],
                    observation["value"],
                    unit_label(registry_unit(series["unit"]), "en", series),
                    "Bank Negara Malaysia",
                    dataset["catalogueUrl"],
                    dataset["termsUrl"],
                    snapshot["snapshot_id"],
                    as_of,
                    series.get("transform", ""),
                ]
            )

    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\r\n")
    writer.writerows(rows)
    encoded = buffer.getvalue().encode("utf-8")
    if len(encoded) > MAX_EXPORT_BYTES:
        raise QueryError(
            "export_too_large_bytes",
            {
                "en": "The export exceeds the configured byte limit. Narrow the request.",
                "ms": "Eksport melebihi had bait yang dikonfigurasikan. Sempitkan permintaan.",
            },
        )
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    return encoded, f"tanyaekonomi-{snapshot['snapshot_id']}-{stamp}.csv"
