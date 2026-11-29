from __future__ import annotations

from datetime import date, datetime
from typing import Any

from ..data import get_source_ref
from ..format import (
    format_basis_points,
    format_observation_date,
    format_percent_change,
    format_value,
    unit_label,
)
from ..registry import units as all_units
from .query import get_last_change


def _value_text(result: dict[str, Any], observation: dict[str, Any], lang: str) -> str:
    return format_value(observation["value"], result["unit"], lang, result["series"])


def _date_text(result: dict[str, Any], observation: dict[str, Any], lang: str) -> str:
    return format_observation_date(observation["date"], result["dataset"]["frequency"], lang)


def _date_phrase(result: dict[str, Any], observation: dict[str, Any], lang: str) -> str:
    date_text = _date_text(result, observation, lang)
    if result["dataset"]["frequency"] == "annual":
        return f"in {date_text}" if lang == "en" else f"pada {date_text}"
    return f"on {date_text}" if lang == "en" else f"pada {date_text}"


def _change_word(change: float, lang: str) -> str:
    if change > 0:
        return "meningkat" if lang == "ms" else "increased"
    if change < 0:
        return "menurun" if lang == "ms" else "decreased"
    return "tidak berubah" if lang == "ms" else "was unchanged"


def _change_sentence(
    result: dict[str, Any],
    previous: dict[str, Any],
    current: dict[str, Any],
    lang: str,
) -> dict[str, str]:
    change = current["value"] - previous["value"]
    if change == 0:
        return {
            "en": f"It was unchanged from the previous observation {_date_phrase(result, previous, 'en')}.",
            "ms": f"Ia tidak berubah daripada pemerhatian sebelumnya {_date_phrase(result, previous, 'ms')}.",
        }
    if result["unit"]["format"] in ("rate", "percentage_point"):
        bps = round(change * 100)
        return {
            "en": f"It {'increased' if change > 0 else 'decreased'} by {abs(bps)} basis points from {_value_text(result, previous, 'en')} {_date_phrase(result, previous, 'en')}.",
            "ms": f"Ia {'meningkat' if change > 0 else 'menurun'} sebanyak {abs(bps)} mata asas daripada {_value_text(result, previous, 'ms')} {_date_phrase(result, previous, 'ms')}.",
        }
    pct = (change / previous["value"]) * 100 if previous["value"] != 0 else None
    return {
        "en": f"It {_change_word(change, 'en')} by {format_value(abs(change), result['unit'], 'en', result['series'])} from {_value_text(result, previous, 'en')} {_date_phrase(result, previous, 'en')}{'.' if pct is None else f' ({format_percent_change(pct)}).'}",
        "ms": f"Ia {_change_word(change, 'ms')} sebanyak {format_value(abs(change), result['unit'], 'ms', result['series'])} daripada {_value_text(result, previous, 'ms')} {_date_phrase(result, previous, 'ms')}{'.' if pct is None else f' ({format_percent_change(pct)}).'}",
    }


def _last_change_sentence(
    result: dict[str, Any], last: dict[str, Any], lang: str
) -> dict[str, str]:
    change = get_last_change(result)
    if change is None:
        return {
            "en": "No change was observed in the selected period.",
            "ms": "Tiada perubahan diperhatikan dalam tempoh dipilih.",
        }
    if change["current"]["date"] == last["date"]:
        sentence = _change_sentence(result, change["previous"], change["current"], lang)
        return {
            "en": f"The latest observation is itself the most recent change. {sentence['en']}",
            "ms": f"Pemerhatian terkini itu sendiri ialah perubahan terakhir. {sentence['ms']}",
        }
    bps = round(change["change"] * 100)
    if result["unit"]["format"] in ("rate", "percentage_point"):
        unit_change = f"{abs(bps)} bps ({format_value(abs(change['change']), all_units()['percentage_point'], lang, result['series'])})"
    else:
        unit_change = format_value(abs(change["change"]), result["unit"], lang, result["series"])
    return {
        "en": f"The most recent change was {_date_phrase(result, change['current'], 'en')}: it {'increased' if change['change'] > 0 else 'decreased'} by {unit_change}, from {_value_text(result, change['previous'], 'en')} to {_value_text(result, change['current'], 'en')}.",
        "ms": f"Perubahan terakhir ialah {_date_phrase(result, change['current'], 'ms')}: ia {'meningkat' if change['change'] > 0 else 'menurun'} sebanyak {unit_change}, daripada {_value_text(result, change['previous'], 'ms')} kepada {_value_text(result, change['current'], 'ms')}.",
    }


def _stat_items(result: dict[str, Any]) -> list[dict[str, Any]]:
    stats = result["statistics"]
    if not stats.get("first") or not stats.get("last"):
        return []
    last = stats["last"]
    items: list[dict[str, Any]] = [
        {
            "label": {"en": "Latest value", "ms": "Nilai terkini"},
            "value": {
                "en": _value_text(result, last, "en"),
                "ms": _value_text(result, last, "ms"),
            },
            "note": {
                "en": _date_text(result, last, "en"),
                "ms": _date_text(result, last, "ms"),
            },
        },
        {
            "label": {"en": "Observations", "ms": "Pemerhatian"},
            "value": {"en": str(stats["count"]), "ms": str(stats["count"])},
        },
    ]
    if stats["first"]["date"] != stats["last"]["date"]:
        if result["unit"]["format"] in ("rate", "percentage_point"):
            change_value = {
                "en": format_basis_points(stats.get("change") or 0),
                "ms": format_basis_points(stats.get("change") or 0),
            }
        else:
            change_value = {
                "en": format_value(stats.get("change") or 0, result["unit"], "en", result["series"]),
                "ms": format_value(stats.get("change") or 0, result["unit"], "ms", result["series"]),
            }
        items.append(
            {
                "label": {"en": "Change over period", "ms": "Perubahan sepanjang tempoh"},
                "value": change_value,
                "note": None
                if stats.get("change_pct") is None
                else {
                    "en": f"{format_percent_change(stats['change_pct'])} {'relative change' if result['unit']['format'] in ('rate', 'percentage_point') else 'change'} from the first observation",
                    "ms": f"{format_percent_change(stats['change_pct'])} {'perubahan relatif' if result['unit']['format'] in ('rate', 'percentage_point') else 'perubahan'} daripada pemerhatian pertama",
                },
            }
        )
    if stats.get("mean") is not None:
        items.append(
            {
                "label": {"en": "Mean", "ms": "Purata"},
                "value": {
                    "en": format_value(stats["mean"], result["unit"], "en", result["series"]),
                    "ms": format_value(stats["mean"], result["unit"], "ms", result["series"]),
                },
            }
        )
    minimum, maximum = stats.get("min"), stats.get("max")
    if minimum and maximum:
        items.append(
            {
                "label": {"en": "Lowest", "ms": "Terendah"},
                "value": {
                    "en": _value_text(result, minimum, "en"),
                    "ms": _value_text(result, minimum, "ms"),
                },
                "note": {
                    "en": _date_text(result, minimum, "en"),
                    "ms": _date_text(result, minimum, "ms"),
                },
            }
        )
        items.append(
            {
                "label": {"en": "Highest", "ms": "Tertinggi"},
                "value": {
                    "en": _value_text(result, maximum, "en"),
                    "ms": _value_text(result, maximum, "ms"),
                },
                "note": {
                    "en": _date_text(result, maximum, "en"),
                    "ms": _date_text(result, maximum, "ms"),
                },
            }
        )
    return items


def _stale_warning(result: dict[str, Any]) -> dict[str, str] | None:
    last = result.get("full_latest") or result["statistics"].get("last")
    if not last:
        return None
    try:
        last_date = datetime.strptime(last["date"], "%Y-%m-%d").date()
    except ValueError:
        return None
    if (date.today() - last_date).days <= 60:
        return None
    frequency = result["dataset"]["frequency"]
    return {
        "en": f"The latest observation in this snapshot is {format_observation_date(last['date'], frequency, 'en')}. The upstream dataset may be newer; check the official source before relying on this for a current decision.",
        "ms": f"Pemerhatian terkini dalam snapshot ini ialah {format_observation_date(last['date'], frequency, 'ms')}. Set data sumber mungkin lebih baharu; semak sumber rasmi sebelum bergantung pada ini untuk keputusan semasa.",
    }


def _sources_for(execution: dict[str, Any]) -> list[dict[str, Any]]:
    sources: dict[str, dict[str, Any]] = {}
    for result in execution["results"]:
        dataset_id = result["dataset"]["id"]
        if dataset_id in sources:
            continue
        source = get_source_ref(dataset_id)
        if result["series"].get("transform") == "absolute_outflow":
            source["transformation"] = {
                "en": "Outflows are shown as positive amounts; the source stores them as negative.",
                "ms": "Aliran keluar dipaparkan sebagai amaun positif; sumber menyimpannya sebagai negatif.",
            }
        elif result["series"].get("chart") == "step":
            source["transformation"] = {
                "en": "Step chart carries values forward for display only; the table lists actual observations.",
                "ms": "Carta langkah membawa nilai ke hadapan untuk paparan sahaja; jadual menyenaraikan pemerhatian sebenar.",
            }
        sources[dataset_id] = source
    return list(sources.values())


def _disclaimer() -> dict[str, Any]:
    return {
        "type": "note",
        "tone": "info",
        "text": {
            "en": "Verified against the local BNM snapshot. AI-generated explanations may contain errors; this is educational information, not personalised financial or investment advice.",
            "ms": "Disahkan terhadap snapshot BNM setempat. Penjelasan yang dijana AI mungkin mengandungi kesilapan; ini maklumat pendidikan, bukan nasihat kewangan atau pelaburan peribadi.",
        },
    }


def _context(execution: dict[str, Any], operation: str) -> dict[str, Any]:
    return {
        "series": execution["plan"]["series"],
        "start_date": execution["plan"].get("start_date"),
        "end_date": execution["plan"].get("end_date"),
        "operation": operation,
    }


def _build_latest(execution: dict[str, Any]) -> dict[str, Any]:
    result = execution["results"][0]
    last = result["statistics"]["last"]
    previous = result["observations"][-2] if len(result["observations"]) > 1 else None
    en_parts = [f"The latest available observation is {_value_text(result, last, 'en')} {_date_phrase(result, last, 'en')}."]
    ms_parts = [f"Pemerhatian terkini yang tersedia ialah {_value_text(result, last, 'ms')} {_date_phrase(result, last, 'ms')}."]
    if previous:
        en_parts.append(_change_sentence(result, previous, last, "en")["en"])
        ms_parts.append(_change_sentence(result, previous, last, "ms")["ms"])
    en_parts.append(_last_change_sentence(result, last, "en")["en"])
    ms_parts.append(_last_change_sentence(result, last, "ms")["ms"])
    warnings = list(execution["warnings"])
    stale = _stale_warning(result)
    if stale:
        warnings.append(stale)
    return {
        "answer_blocks": [
            {"type": "headline", "text": {"en": f"{result['series']['label']['en']}: {_value_text(result, last, 'en')}", "ms": f"{result['series']['label']['ms']}: {_value_text(result, last, 'ms')}"}},
            {"type": "paragraph", "text": {"en": " ".join(en_parts), "ms": " ".join(ms_parts)}},
            {"type": "stats", "items": _stat_items(result)},
            {"type": "chart", "spec": execution["chart"]},
            {"type": "table", "spec": execution["table"]},
            _disclaimer(),
        ],
        "sources": _sources_for(execution),
        "warnings": warnings,
        "context": _context(execution, "latest"),
    }


def _build_value_at(execution: dict[str, Any]) -> dict[str, Any]:
    result = execution["results"][0]
    last = result["statistics"]["last"]
    first = result["observations"][0]
    previous = result["observations"][-2] if len(result["observations"]) > 1 else None
    frequency = result["dataset"]["frequency"]
    is_single_period = first["date"] == last["date"] or frequency == "annual"
    if is_single_period:
        period_en = _date_text(result, last, "en")
        period_ms = _date_text(result, last, "ms")
        en_parts = [f"The value for {period_en} is {_value_text(result, last, 'en')}."]
        ms_parts = [f"Nilai bagi {period_ms} ialah {_value_text(result, last, 'ms')}."]
        headline = {
            "en": f"{result['series']['label']['en']} in {period_en}: {_value_text(result, last, 'en')}",
            "ms": f"{result['series']['label']['ms']} pada {period_ms}: {_value_text(result, last, 'ms')}",
        }
    else:
        range_en = f"{_date_text(result, first, 'en')} – {_date_text(result, last, 'en')}"
        range_ms = f"{_date_text(result, first, 'ms')} – {_date_text(result, last, 'ms')}"
        en_parts = [f"The last observation in {range_en} is {_value_text(result, last, 'en')} {_date_phrase(result, last, 'en')}."]
        ms_parts = [f"Pemerhatian terakhir dalam {range_ms} ialah {_value_text(result, last, 'ms')} {_date_phrase(result, last, 'ms')}."]
        headline = {
            "en": f"{result['series']['label']['en']} in the selected period: {_value_text(result, last, 'en')}",
            "ms": f"{result['series']['label']['ms']} dalam tempoh dipilih: {_value_text(result, last, 'ms')}",
        }
    if previous:
        en_parts.append(_change_sentence(result, previous, last, "en")["en"])
        ms_parts.append(_change_sentence(result, previous, last, "ms")["ms"])
    warnings = list(execution["warnings"])
    stale = _stale_warning(result)
    if stale:
        warnings.append(stale)
    return {
        "answer_blocks": [
            {"type": "headline", "text": headline},
            {"type": "paragraph", "text": {"en": " ".join(en_parts), "ms": " ".join(ms_parts)}},
            {"type": "stats", "items": _stat_items(result)},
            {"type": "chart", "spec": execution["chart"]},
            {"type": "table", "spec": execution["table"]},
            _disclaimer(),
        ],
        "sources": _sources_for(execution),
        "warnings": warnings,
        "context": _context(execution, "value_at"),
    }


def _change_text(result: dict[str, Any], stats: dict[str, Any], lang: str) -> str:
    if result["unit"]["format"] in ("rate", "percentage_point"):
        return f"{format_basis_points(stats.get('change') or 0)} ({format_value(stats.get('change') or 0, all_units()['percentage_point'], lang, result['series'])})"
    value = format_value(stats.get("change") or 0, result["unit"], lang, result["series"])
    change_pct = stats.get("change_pct")
    pct_text = "" if change_pct is None else f" ({format_percent_change(change_pct)})"
    return f"{value}{pct_text}"


def _build_trend(execution: dict[str, Any]) -> dict[str, Any]:
    result = execution["results"][0]
    stats = result["statistics"]
    first, last, minimum, maximum = stats["first"], stats["last"], stats["min"], stats["max"]
    en_paragraph = (
        f"From {_date_text(result, first, 'en')} to {_date_text(result, last, 'en')}, "
        f"{result['series']['label']['en']} moved from {_value_text(result, first, 'en')} to {_value_text(result, last, 'en')}, "
        f"a change of {_change_text(result, stats, 'en')}. The highest value was {_value_text(result, maximum, 'en')} {_date_phrase(result, maximum, 'en')}; "
        f"the lowest was {_value_text(result, minimum, 'en')} {_date_phrase(result, minimum, 'en')}; "
        f"the mean was {format_value(stats['mean'], result['unit'], 'en', result['series'])} across {stats['count']} observation(s)."
    )
    ms_paragraph = (
        f"Dari {_date_text(result, first, 'ms')} hingga {_date_text(result, last, 'ms')}, "
        f"{result['series']['label']['ms']} bergerak daripada {_value_text(result, first, 'ms')} kepada {_value_text(result, last, 'ms')}, "
        f"perubahan {_change_text(result, stats, 'ms')}. Nilai tertinggi ialah {_value_text(result, maximum, 'ms')} {_date_phrase(result, maximum, 'ms')}; "
        f"terendah ialah {_value_text(result, minimum, 'ms')} {_date_phrase(result, minimum, 'ms')}; "
        f"purata ialah {format_value(stats['mean'], result['unit'], 'ms', result['series'])} merentas {stats['count']} pemerhatian."
    )
    warnings = list(execution["warnings"])
    stale = _stale_warning(result)
    if stale:
        warnings.append(stale)
    return {
        "answer_blocks": [
            {"type": "headline", "text": {"en": f"{result['series']['label']['en']}: {_value_text(result, first, 'en')} → {_value_text(result, last, 'en')}", "ms": f"{result['series']['label']['ms']}: {_value_text(result, first, 'ms')} → {_value_text(result, last, 'ms')}"}},
            {"type": "paragraph", "text": {"en": en_paragraph, "ms": ms_paragraph}},
            {"type": "stats", "items": _stat_items(result)},
            {"type": "chart", "spec": execution["chart"]},
            {"type": "table", "spec": execution["table"]},
            _disclaimer(),
        ],
        "sources": _sources_for(execution),
        "warnings": warnings,
        "context": _context(execution, "trend"),
    }


def _build_stats(execution: dict[str, Any]) -> dict[str, Any]:
    result = execution["results"][0]
    stats = result["statistics"]
    first, last, minimum, maximum = stats["first"], stats["last"], stats["min"], stats["max"]
    en_paragraph = (
        f"Across {stats['count']} observation(s) from {_date_text(result, first, 'en')} to {_date_text(result, last, 'en')}, "
        f"the mean was {format_value(stats['mean'], result['unit'], 'en', result['series'])}, "
        f"the highest was {_value_text(result, maximum, 'en')} {_date_phrase(result, maximum, 'en')}, "
        f"and the lowest was {_value_text(result, minimum, 'en')} {_date_phrase(result, minimum, 'en')}."
    )
    ms_paragraph = (
        f"Merentas {stats['count']} pemerhatian dari {_date_text(result, first, 'ms')} hingga {_date_text(result, last, 'ms')}, "
        f"purata ialah {format_value(stats['mean'], result['unit'], 'ms', result['series'])}, "
        f"tertinggi ialah {_value_text(result, maximum, 'ms')} {_date_phrase(result, maximum, 'ms')}, "
        f"dan terendah ialah {_value_text(result, minimum, 'ms')} {_date_phrase(result, minimum, 'ms')}."
    )
    warnings = list(execution["warnings"])
    stale = _stale_warning(result)
    if stale:
        warnings.append(stale)
    return {
        "answer_blocks": [
            {"type": "headline", "text": {"en": f"Summary statistics: {result['series']['label']['en']}", "ms": f"Statistik ringkasan: {result['series']['label']['ms']}"}},
            {"type": "paragraph", "text": {"en": en_paragraph, "ms": ms_paragraph}},
            {"type": "stats", "items": _stat_items(result)},
            {"type": "chart", "spec": execution["chart"]},
            {"type": "table", "spec": execution["table"]},
            _disclaimer(),
        ],
        "sources": _sources_for(execution),
        "warnings": warnings,
        "context": _context(execution, "stats"),
    }


def _build_last_change(execution: dict[str, Any]) -> dict[str, Any]:
    result = execution["results"][0]
    last = result["statistics"]["last"]
    change = get_last_change(result)
    headline = (
        {
            "en": f"{result['series']['label']['en']} last changed {_date_phrase(result, change['current'], 'en')}",
            "ms": f"{result['series']['label']['ms']} terakhir berubah {_date_phrase(result, change['current'], 'ms')}",
        }
        if change
        else {
            "en": f"{result['series']['label']['en']} did not change in the selected period",
            "ms": f"{result['series']['label']['ms']} tidak berubah dalam tempoh dipilih",
        }
    )
    en_sentence = _last_change_sentence(result, last, "en")["en"]
    ms_sentence = _last_change_sentence(result, last, "ms")["ms"]
    items: list[dict[str, Any]] = []
    if change:
        items.extend(
            [
                {"label": {"en": "Change date", "ms": "Tarikh perubahan"}, "value": {"en": _date_text(result, change["current"], "en"), "ms": _date_text(result, change["current"], "ms")}},
                {"label": {"en": "Previous value", "ms": "Nilai sebelumnya"}, "value": {"en": _value_text(result, change["previous"], "en"), "ms": _value_text(result, change["previous"], "ms")}},
                {"label": {"en": "New value", "ms": "Nilai baharu"}, "value": {"en": _value_text(result, change["current"], "en"), "ms": _value_text(result, change["current"], "ms")}},
                {
                    "label": {"en": "Change", "ms": "Perubahan"},
                    "value": {
                        "en": format_basis_points(change["change"]) if result["unit"]["format"] in ("rate", "percentage_point") else format_value(change["change"], result["unit"], "en", result["series"]),
                        "ms": format_basis_points(change["change"]) if result["unit"]["format"] in ("rate", "percentage_point") else format_value(change["change"], result["unit"], "ms", result["series"]),
                    },
                },
            ]
        )
    items.append(
        {
            "label": {"en": "Latest value", "ms": "Nilai terkini"},
            "value": {"en": _value_text(result, last, "en"), "ms": _value_text(result, last, "ms")},
            "note": {"en": _date_text(result, last, "en"), "ms": _date_text(result, last, "ms")},
        }
    )
    warnings = list(execution["warnings"])
    stale = _stale_warning(result)
    if stale:
        warnings.append(stale)
    return {
        "answer_blocks": [
            {"type": "headline", "text": headline},
            {"type": "paragraph", "text": {"en": f"{en_sentence} The latest observation is {_value_text(result, last, 'en')} {_date_phrase(result, last, 'en')}.", "ms": f"{ms_sentence} Pemerhatian terkini ialah {_value_text(result, last, 'ms')} {_date_phrase(result, last, 'ms')}."}},
            {"type": "stats", "items": items},
            {"type": "chart", "spec": execution["chart"]},
            {"type": "table", "spec": execution["table"]},
            _disclaimer(),
        ],
        "sources": _sources_for(execution),
        "warnings": warnings,
        "context": _context(execution, "last_change"),
    }


def _build_comparison(execution: dict[str, Any]) -> dict[str, Any]:
    results = execution["results"]
    sentences = []
    for result in results:
        stats = result["statistics"]
        change = _change_text(result, stats, "en")
        change_ms = _change_text(result, stats, "ms")
        sentences.append(
            {
                "en": f"{result['series']['label']['en']} moved from {_value_text(result, stats['first'], 'en')} {_date_phrase(result, stats['first'], 'en')} to {_value_text(result, stats['last'], 'en')} {_date_phrase(result, stats['last'], 'en')} ({change}).",
                "ms": f"{result['series']['label']['ms']} bergerak daripada {_value_text(result, stats['first'], 'ms')} {_date_phrase(result, stats['first'], 'ms')} kepada {_value_text(result, stats['last'], 'ms')} {_date_phrase(result, stats['last'], 'ms')} ({change_ms}).",
            }
        )
    mode_note = (
        {
            "en": " The comparison is indexed to 100 at the first common observation because the units differ or an index was requested; it shows relative change, not absolute levels.",
            "ms": " Perbandingan diindekskan kepada 100 pada pemerhatian sepunya pertama kerana unit berbeza atau indeks diminta; ia menunjukkan perubahan relatif, bukan tahap mutlak.",
        }
        if execution.get("comparison") and execution["comparison"]["mode"] == "indexed"
        else {"en": "", "ms": ""}
    )
    stats_items = []
    for result in results:
        last = result["statistics"]["last"]
        stats = result["statistics"]
        stats_items.extend(
            [
                {
                    "label": {"en": f"{result['series']['label']['en']}: latest", "ms": f"{result['series']['label']['ms']}: terkini"},
                    "value": {"en": _value_text(result, last, "en"), "ms": _value_text(result, last, "ms")},
                    "note": {"en": _date_text(result, last, "en"), "ms": _date_text(result, last, "ms")},
                },
                {
                    "label": {"en": f"{result['series']['label']['en']}: change", "ms": f"{result['series']['label']['ms']}: perubahan"},
                    "value": {
                        "en": format_basis_points(stats.get("change") or 0) if result["unit"]["format"] in ("rate", "percentage_point") else format_value(stats.get("change") or 0, result["unit"], "en", result["series"]),
                        "ms": format_basis_points(stats.get("change") or 0) if result["unit"]["format"] in ("rate", "percentage_point") else format_value(stats.get("change") or 0, result["unit"], "ms", result["series"]),
                    },
                },
            ]
        )
    warnings = list(execution["warnings"])
    for result in results:
        stale = _stale_warning(result)
        if stale:
            warnings.append(stale)
    return {
        "answer_blocks": [
            {"type": "headline", "text": {"en": f"Comparison: {' vs '.join(result['series']['label']['en'] for result in results)}", "ms": f"Perbandingan: {' vs '.join(result['series']['label']['ms'] for result in results)}"}},
            {"type": "paragraph", "text": {"en": " ".join(sentence["en"] for sentence in sentences) + mode_note["en"], "ms": " ".join(sentence["ms"] for sentence in sentences) + mode_note["ms"]}},
            {"type": "stats", "items": stats_items},
            {"type": "chart", "spec": execution["chart"]},
            {"type": "table", "spec": execution["table"]},
            _disclaimer(),
        ],
        "sources": _sources_for(execution),
        "warnings": warnings,
        "context": _context(execution, "compare"),
    }


def _dedupe_warnings(warnings: list[dict[str, str]]) -> list[dict[str, str]]:
    seen = set()
    result = []
    for warning in warnings:
        key = warning["en"]
        if key in seen:
            continue
        seen.add(key)
        result.append(warning)
    return result


def build_query_answer(execution: dict[str, Any], operation: str) -> dict[str, Any]:
    if operation == "value_at":
        built = _build_value_at(execution)
    elif operation == "trend":
        built = _build_trend(execution)
    elif operation == "stats":
        built = _build_stats(execution)
    elif operation == "last_change":
        built = _build_last_change(execution)
    elif operation == "compare":
        built = _build_comparison(execution)
    else:
        built = _build_latest(execution)
    built["warnings"] = _dedupe_warnings(built["warnings"])
    return built


def make_plan(
    operation: str,
    series: list[dict[str, Any]],
    start: str | None,
    end: str | None,
    normalize: bool = False,
) -> dict[str, Any]:
    return {
        "operation": operation,
        "series": series,
        "start_date": start,
        "end_date": end,
        "normalize": normalize,
        "limit": 50_000,
    }
