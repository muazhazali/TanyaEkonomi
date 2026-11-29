from __future__ import annotations

from typing import Any

from ..config import MAX_CHART_POINTS, MAX_EXPORT_ROWS, MAX_TABLE_ROWS
from ..data import get_series_observations, get_snapshot_info
from ..format import (
    format_observation_date,
    format_value,
    unit_for,
    unit_label,
)
from ..registry import get_dataset, get_series, unit as registry_unit
from ..registry import units as all_units


class QueryError(Exception):
    def __init__(self, code: str, localized: dict[str, str]):
        super().__init__(localized["en"])
        self.code = code
        self.localized = localized


def _filter_range(
    observations: list[dict[str, Any]], start: str | None, end: str | None
) -> list[dict[str, Any]]:
    return [
        observation
        for observation in observations
        if (not start or observation["date"] >= start)
        and (not end or observation["date"] <= end)
    ]


def _compute_statistics(observations: list[dict[str, Any]]) -> dict[str, Any]:
    if not observations:
        return {"count": 0}
    first = observations[0]
    last = observations[-1]
    minimum = observations[0]
    maximum = observations[0]
    total = 0.0
    for observation in observations:
        total += observation["value"]
        if observation["value"] < minimum["value"]:
            minimum = observation
        if observation["value"] > maximum["value"]:
            maximum = observation
    change = last["value"] - first["value"]
    return {
        "count": len(observations),
        "first": first,
        "last": last,
        "min": minimum,
        "max": maximum,
        "mean": total / len(observations),
        "change": change,
        "change_pct": (change / first["value"]) * 100 if first["value"] != 0 else None,
        "change_pp": change,
    }


def _resolve_refs(plan: dict[str, Any]) -> list[tuple[dict[str, Any], dict[str, Any], dict[str, Any]]]:
    resolved = []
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
        resolved.append((ref, dataset, series))
    return resolved


def _make_series_result(
    ref: dict[str, Any],
    dataset: dict[str, Any],
    series: dict[str, Any],
    observations: list[dict[str, Any]],
    full_latest: dict[str, Any] | None,
    missing: int,
) -> dict[str, Any]:
    return {
        "ref": ref,
        "dataset": dataset,
        "series": series,
        "unit": registry_unit(series["unit"]),
        "observations": observations,
        "statistics": _compute_statistics(observations),
        "full_latest": full_latest,
        "missing": missing,
        "notes": series.get("notes", []),
    }


def _downsample(items: list[Any], maximum: int) -> list[Any]:
    if len(items) <= maximum:
        return items
    step = (len(items) - 1) / (maximum - 1)
    return [items[round(index * step)] for index in range(maximum)]


def _axis_labels(frequency: str) -> dict[str, str]:
    if frequency == "annual":
        return {"en": "Year", "ms": "Tahun"}
    return {"en": "Date", "ms": "Tarikh"}


def _chart_type_for(series_list: list[dict[str, Any]]) -> str:
    if all(series["chart"] == "bar" for series in series_list):
        return "bar"
    if all(series["chart"] == "step" for series in series_list):
        return "step"
    return "line"


def _build_single_chart(result: dict[str, Any], warnings: list[dict[str, str]]) -> dict[str, Any]:
    dataset = result["dataset"]
    series = result["series"]
    unit = result["unit"]
    observations = result["observations"]
    points = [
        {"x": observation["date"], "y": observation["value"]}
        for observation in _downsample(observations, MAX_CHART_POINTS)
    ]
    if len(observations) > MAX_CHART_POINTS:
        warnings.append(
            {
                "en": f"The chart shows {MAX_CHART_POINTS} evenly spaced points from {len(observations)} observations. Statistics and CSV export use all observations.",
                "ms": f"Carta menunjukkan {MAX_CHART_POINTS} titik berselang secara seragam daripada {len(observations)} pemerhatian. Statistik dan eksport CSV menggunakan semua pemerhatian.",
            }
        )
    notes = list(result["notes"])
    if series["chart"] == "step":
        notes.append(
            {
                "en": "The step chart carries each value forward for display only. The table and export list the actual observations.",
                "ms": "Carta langkah membawa setiap nilai ke hadapan untuk paparan sahaja. Jadual dan eksport menyenaraikan pemerhatian sebenar.",
            }
        )
    if result["missing"] > 0:
        notes.append(
            {
                "en": f"{result['missing']} missing or non-numeric source value(s) were skipped; no values were interpolated.",
                "ms": f"{result['missing']} nilai sumber yang hilang atau bukan angka telah dilangkau; tiada nilai diinterpolasi.",
            }
        )
    label = series.get("unitLabel") or unit["label"]
    return {
        "id": f"{dataset['id']}-{series['id']}",
        "type": series["chart"],
        "title": series["label"],
        "x_label": _axis_labels(dataset["frequency"]),
        "y_label": label,
        "unit": unit["id"],
        "unit_label": label,
        "frequency": dataset["frequency"],
        "precision": series.get("precision", unit.get("precision", 2)),
        "series": [
            {
                "id": series["id"],
                "label": series["label"],
                "points": points,
                "chart": series["chart"],
            }
        ],
        "notes": notes,
    }


def _table_rows_for(result: dict[str, Any], limit: int) -> tuple[list[dict[str, Any]], int]:
    observations = result["observations"]
    total = len(observations)
    slice_size = max(limit, 60) if result["dataset"]["frequency"] == "annual" else limit
    selected = observations[-slice_size:]
    rows = []
    for observation in selected:
        rows.append(
            {
                "date": {
                    "en": format_observation_date(
                        observation["date"], result["dataset"]["frequency"], "en"
                    ),
                    "ms": format_observation_date(
                        observation["date"], result["dataset"]["frequency"], "ms"
                    ),
                },
                "value": {
                    "en": format_value(
                        observation["value"], result["unit"], "en", result["series"]
                    ),
                    "ms": format_value(
                        observation["value"], result["unit"], "ms", result["series"]
                    ),
                },
            }
        )
    return rows, total


def _build_single_table(result: dict[str, Any], plan: dict[str, Any]) -> dict[str, Any]:
    rows, total = _table_rows_for(result, MAX_TABLE_ROWS)
    is_annual = result["dataset"]["frequency"] == "annual"
    return {
        "id": f"{result['dataset']['id']}-{result['series']['id']}-table",
        "caption": {
            "en": f"{result['series']['label']['en']} ({unit_label(result['unit'], 'en', result['series'])}) — {total} observation(s). Showing {len(rows)}.",
            "ms": f"{result['series']['label']['ms']} ({unit_label(result['unit'], 'ms', result['series'])}) — {total} pemerhatian. Memaparkan {len(rows)}.",
        },
        "columns": [
            {
                "key": "date",
                "label": {"en": "Year" if is_annual else "Date", "ms": "Tahun" if is_annual else "Tarikh"},
            },
            {"key": "value", "label": {"en": "Value", "ms": "Nilai"}, "numeric": True},
        ],
        "rows": rows,
        "total_rows": total,
        "shown_rows": len(rows),
        "export_plan": {**plan, "limit": MAX_EXPORT_ROWS},
    }


def _index_series(result: dict[str, Any], base_date: str) -> tuple[list[dict[str, Any]], bool]:
    base = next(
        (observation for observation in result["observations"] if observation["date"] == base_date),
        None,
    )
    if base is None or base["value"] == 0:
        return [], False
    return (
        [
            {"x": observation["date"], "y": (observation["value"] / base["value"]) * 100}
            for observation in result["observations"]
        ],
        True,
    )


def _build_comparison(
    plan: dict[str, Any],
    results: list[dict[str, Any]],
    warnings: list[dict[str, str]],
) -> tuple[dict[str, Any], dict[str, Any], dict[str, Any]]:
    if len(results) < 2:
        raise QueryError(
            "comparison_needs_two",
            {
                "en": "A comparison needs at least two resolved series.",
                "ms": "Perbandingan memerlukan sekurang-kurangnya dua siri yang telah diselesaikan.",
            },
        )
    left, right = results[0], results[1]
    same_unit = left["unit"]["id"] == right["unit"]["id"]
    same_frequency = left["dataset"]["frequency"] == right["dataset"]["frequency"]
    irregular = (
        left["dataset"]["frequency"] == "event" or right["dataset"]["frequency"] == "event"
    )
    can_align = same_frequency and not irregular

    if not same_frequency:
        warnings.append(
            {
                "en": "The two series have different frequencies. They are shown separately and are not joined point-for-point.",
                "ms": "Kedua-dua siri mempunyai kekerapan berbeza. Ia dipaparkan secara berasingan dan tidak digabungkan titik demi titik.",
            }
        )
    if irregular:
        warnings.append(
            {
                "en": "Irregular event series cannot be aligned point-for-point. Each series is plotted on its own observation dates.",
                "ms": "Siri peristiwa tidak tetap tidak boleh diselaraskan titik demi titik. Setiap siri diplot pada tarikh pemerhatiannya sendiri.",
            }
        )

    if can_align:
        right_by_date = {observation["date"]: observation for observation in right["observations"]}
        common = [
            observation
            for observation in left["observations"]
            if observation["date"] in right_by_date
        ]
        if common:
            common_start = common[0]["date"]
            common_end = common[-1]["date"]
            indexed = (not same_unit) or bool(plan.get("normalize"))
            left_points: list[dict[str, Any]] = []
            right_points: list[dict[str, Any]] = []
            if indexed:
                left_indexed, left_ok = _index_series(left, common_start)
                right_indexed, right_ok = _index_series(right, common_start)
                if not left_ok or not right_ok:
                    warnings.append(
                        {
                            "en": "One series has a zero base value, so an index cannot be computed. Levels are shown instead.",
                            "ms": "Satu siri mempunyai nilai asas sifar, jadi indeks tidak boleh dikira. Tahap dipaparkan sebagai ganti.",
                        }
                    )
                    indexed = False
                    if not same_unit:
                        raise QueryError(
                            "incompatible_units",
                            {
                                "en": "The series use different units and cannot be compared as levels. Choose comparable series or request an index.",
                                "ms": "Siri ini menggunakan unit berbeza dan tidak boleh dibandingkan sebagai tahap. Pilih siri yang setanding atau minta indeks.",
                            },
                        )
                else:
                    left_points, right_points = left_indexed, right_indexed
            if not indexed:
                left_points = [
                    {"x": observation["date"], "y": observation["value"]} for observation in common
                ]
                right_points = [
                    {"x": observation["date"], "y": right_by_date[observation["date"]]["value"]}
                    for observation in common
                ]
            if indexed:
                warnings.append(
                    {
                        "en": f"The comparison is indexed to 100 at {common_start}. It shows relative change, not absolute levels or currency values.",
                        "ms": f"Perbandingan diindekskan kepada 100 pada {common_start}. Ia menunjukkan perubahan relatif, bukan tahap mutlak atau nilai mata wang.",
                    }
                )
            unit = all_units()["index"] if indexed else left["unit"]
            precision = 1 if indexed else max(left["unit"].get("precision", 2), right["unit"].get("precision", 2))
            chart_series = [
                {"id": left["series"]["id"], "label": left["series"]["label"], "points": left_points, "chart": "line"},
                {"id": right["series"]["id"], "label": right["series"]["label"], "points": right_points, "chart": "line"},
            ]
            chart = {
                "id": f"compare-{left['series']['id']}-{right['series']['id']}",
                "type": "line",
                "title": {
                    "en": f"{left['series']['label']['en']} vs {right['series']['label']['en']}",
                    "ms": f"{left['series']['label']['ms']} vs {right['series']['label']['ms']}",
                },
                "x_label": {"en": "Date", "ms": "Tarikh"},
                "y_label": all_units()["index"]["label"] if indexed else left["unit"]["label"],
                "unit": unit["id"],
                "unit_label": all_units()["index"]["label"] if indexed else left["unit"]["label"],
                "frequency": left["dataset"]["frequency"],
                "precision": precision,
                "series": chart_series,
                "notes": (
                    [
                        {
                            "en": "Index: first common observation = 100.",
                            "ms": "Indeks: pemerhatian sepunya pertama = 100.",
                        }
                    ]
                    if indexed
                    else []
                )
                + list(left["notes"])
                + list(right["notes"]),
            }
            aligned_points = [
                {"date": point["x"], "values": [point["y"], right_points[index]["y"]]}
                for index, point in enumerate(left_points)
            ]
            rows = []
            for point in aligned_points[-MAX_TABLE_ROWS:]:
                rows.append(
                    {
                        "date": {
                            "en": format_observation_date(point["date"], left["dataset"]["frequency"], "en"),
                            "ms": format_observation_date(point["date"], left["dataset"]["frequency"], "ms"),
                        },
                        "left": {
                            "en": format_value(point["values"][0], unit, "en", None, precision),
                            "ms": format_value(point["values"][0], unit, "ms", None, precision),
                        },
                        "right": {
                            "en": format_value(point["values"][1], unit, "en", None, precision),
                            "ms": format_value(point["values"][1], unit, "ms", None, precision),
                        },
                    }
                )
            table = {
                "id": f"compare-{left['series']['id']}-{right['series']['id']}-table",
                "caption": {
                    "en": f"{left['series']['label']['en']} vs {right['series']['label']['en']} ({'index' if indexed else unit['label']['en']}) — {len(aligned_points)} common observation(s).",
                    "ms": f"{left['series']['label']['ms']} vs {right['series']['label']['ms']} ({'indeks' if indexed else unit['label']['ms']}) — {len(aligned_points)} pemerhatian sepunya.",
                },
                "columns": [
                    {
                        "key": "date",
                        "label": {"en": "Year" if left["dataset"]["frequency"] == "annual" else "Date", "ms": "Tahun" if left["dataset"]["frequency"] == "annual" else "Tarikh"},
                    },
                    {"key": "left", "label": left["series"]["label"], "numeric": True},
                    {"key": "right", "label": right["series"]["label"], "numeric": True},
                ],
                "rows": rows,
                "total_rows": len(aligned_points),
                "shown_rows": len(rows),
                "export_plan": {**plan, "limit": MAX_EXPORT_ROWS},
            }
            comparison = {
                "mode": "indexed" if indexed else "levels",
                "series": [left["ref"], right["ref"]],
                "points": aligned_points,
                "unit": unit["id"],
                "commonStart": common_start,
                "commonEnd": common_end,
                "note": {
                    "en": "Indexed to 100 at the first common observation.",
                    "ms": "Diindekskan kepada 100 pada pemerhatian sepunya pertama.",
                }
                if indexed
                else None,
            }
            return comparison, chart, table

        warnings.append(
            {
                "en": "The series have no common observation dates. They are shown separately.",
                "ms": "Siri ini tidak mempunyai tarikh pemerhatian yang sama. Ia dipaparkan secara berasingan.",
            }
        )

    indexed = not same_unit
    left_points = [
        {"x": observation["date"], "y": observation["value"]} for observation in left["observations"]
    ]
    right_points = [
        {"x": observation["date"], "y": observation["value"]} for observation in right["observations"]
    ]
    if indexed:
        left_points, left_ok = _index_series(left, left["observations"][0]["date"])
        right_points, right_ok = _index_series(right, right["observations"][0]["date"])
        if not left_ok or not right_ok:
            raise QueryError(
                "incompatible_units",
                {
                    "en": "The series use different units and cannot be compared as levels. Choose comparable series.",
                    "ms": "Siri ini menggunakan unit berbeza dan tidak boleh dibandingkan sebagai tahap. Pilih siri yang setanding.",
                },
            )
        warnings.append(
            {
                "en": "Each series is indexed to 100 at its own first observation in the selected period because the units differ.",
                "ms": "Setiap siri diindekskan kepada 100 pada pemerhatian pertamanya dalam tempoh dipilih kerana unitnya berbeza.",
            }
        )
    unit = all_units()["index"] if indexed else left["unit"]
    precision = 1 if indexed else max(left["unit"].get("precision", 2), right["unit"].get("precision", 2))
    chart = {
        "id": f"compare-{left['series']['id']}-{right['series']['id']}",
        "type": _chart_type_for([left["series"], right["series"]]),
        "title": {
            "en": f"{left['series']['label']['en']} vs {right['series']['label']['en']}",
            "ms": f"{left['series']['label']['ms']} vs {right['series']['label']['ms']}",
        },
        "x_label": {"en": "Date", "ms": "Tarikh"},
        "y_label": all_units()["index"]["label"] if indexed else left["unit"]["label"],
        "unit": unit["id"],
        "unit_label": all_units()["index"]["label"] if indexed else left["unit"]["label"],
        "frequency": left["dataset"]["frequency"],
        "precision": precision,
        "series": [
            {"id": left["series"]["id"], "label": left["series"]["label"], "points": _downsample(left_points, MAX_CHART_POINTS), "chart": _chart_type_for([left["series"], right["series"]])},
            {"id": right["series"]["id"], "label": right["series"]["label"], "points": _downsample(right_points, MAX_CHART_POINTS), "chart": _chart_type_for([left["series"], right["series"]])},
        ],
        "notes": [
            {
                "en": "The series are not aligned point-for-point. Each line uses its own observation dates.",
                "ms": "Siri ini tidak diselaraskan titik demi titik. Setiap garis menggunakan tarikh pemerhatiannya sendiri.",
            }
        ]
        + list(left["notes"])
        + list(right["notes"]),
    }
    rows = []
    for result in (left, right):
        for observation in reversed(result["observations"][-12:]):
            rows.append(
                {
                    "date": {
                        "en": format_observation_date(observation["date"], result["dataset"]["frequency"], "en"),
                        "ms": format_observation_date(observation["date"], result["dataset"]["frequency"], "ms"),
                    },
                    "series": result["series"]["label"],
                    "value": {
                        "en": format_value(observation["value"], result["unit"], "en", result["series"]),
                        "ms": format_value(observation["value"], result["unit"], "ms", result["series"]),
                    },
                }
            )
    table = {
        "id": f"compare-{left['series']['id']}-{right['series']['id']}-table",
        "caption": {
            "en": f"{left['series']['label']['en']} and {right['series']['label']['en']}, latest 12 observations per series.",
            "ms": f"{left['series']['label']['ms']} dan {right['series']['label']['ms']}, 12 pemerhatian terkini setiap siri.",
        },
        "columns": [
            {"key": "date", "label": {"en": "Date", "ms": "Tarikh"}},
            {"key": "series", "label": {"en": "Series", "ms": "Siri"}},
            {"key": "value", "label": {"en": "Value", "ms": "Nilai"}, "numeric": True},
        ],
        "rows": rows,
        "total_rows": len(left["observations"]) + len(right["observations"]),
        "shown_rows": len(rows),
        "export_plan": {**plan, "limit": MAX_EXPORT_ROWS},
    }
    comparison = {
        "mode": "indexed" if indexed else "levels",
        "series": [left["ref"], right["ref"]],
        "points": [],
        "unit": unit["id"],
        "note": {
            "en": "Each series is indexed to 100 at its own first observation.",
            "ms": "Setiap siri diindekskan kepada 100 pada pemerhatian pertamanya sendiri.",
        }
        if indexed
        else None,
    }
    return comparison, chart, table


def execute_plan(plan: dict[str, Any]) -> dict[str, Any]:
    if not plan.get("series"):
        raise QueryError(
            "no_series",
            {
                "en": "No series were resolved for this question.",
                "ms": "Tiada siri diselesaikan untuk soalan ini.",
            },
        )
    if plan.get("operation") == "compare" and len(plan["series"]) < 2:
        raise QueryError(
            "comparison_needs_two",
            {"en": "A comparison needs two series.", "ms": "Perbandingan memerlukan dua siri."},
        )
    normalized = {**plan, "limit": min(max(int(plan.get("limit") or MAX_EXPORT_ROWS), 1), MAX_EXPORT_ROWS)}
    refs = _resolve_refs(normalized)
    warnings: list[dict[str, str]] = []
    results = []
    for ref, dataset, series in refs:
        observations, missing = get_series_observations(dataset["id"], series)
        filtered = _filter_range(
            observations, normalized.get("start_date"), normalized.get("end_date")
        )
        if not filtered:
            raise QueryError(
                "no_observations",
                {
                    "en": f"No observations for {series['label']['en']} in the selected period.",
                    "ms": f"Tiada pemerhatian untuk {series['label']['ms']} dalam tempoh dipilih.",
                },
            )
        results.append(
            _make_series_result(
                ref, dataset, series, filtered, observations[-1], missing
            )
        )

    comparison = None
    if normalized.get("operation") == "compare":
        comparison, chart, table = _build_comparison(normalized, results, warnings)
    else:
        chart = _build_single_chart(results[0], warnings)
        table = _build_single_table(results[0], normalized)

    if normalized.get("operation") in ("trend", "stats"):
        for result in results:
            if len(result["observations"]) == 1:
                warnings.append(
                    {
                        "en": f"Only one observation is available for {result['series']['label']['en']} in this period; a trend cannot be described.",
                        "ms": f"Hanya satu pemerhatian tersedia untuk {result['series']['label']['ms']} dalam tempoh ini; trend tidak dapat dihuraikan.",
                    }
                )
    return {
        "plan": normalized,
        "results": results,
        "comparison": comparison,
        "chart": chart,
        "table": table,
        "warnings": warnings,
        "snapshot_id": get_snapshot_info()["snapshot_id"],
    }


def get_last_change(result: dict[str, Any]) -> dict[str, Any] | None:
    observations = result["observations"]
    for index in range(len(observations) - 1, 0, -1):
        if observations[index]["value"] != observations[index - 1]["value"]:
            return {
                "current": observations[index],
                "previous": observations[index - 1],
                "change": observations[index]["value"] - observations[index - 1]["value"],
            }
    return None
