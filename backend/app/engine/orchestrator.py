from __future__ import annotations

import re
from typing import Any

from ..data import get_snapshot_info, get_source_ref
from ..registry import (
    datasets,
    get_dataset,
    get_series,
    glossary_by_id,
)
from .answer import build_query_answer, make_plan
from .dates import extract_range
from .intent import classify_intent, is_refinement
from .query import QueryError, execute_plan
from .resolve import (
    SeriesCandidate,
    resolve_dataset_candidates,
    resolve_glossary,
    resolve_series,
    resolve_series_candidates,
    split_comparison,
)
from .text import detect_language, normalize

SUGGESTED_QUESTIONS = [
    {"en": "What is the latest OPR?", "ms": "Berapakah OPR terkini?"},
    {"en": "Show the OPR trend since 2004.", "ms": "Tunjukkan trend OPR sejak 2004."},
    {
        "en": "What was federal government revenue in 2024?",
        "ms": "Berapakah hasil kerajaan persekutuan pada 2024?",
    },
    {
        "en": "Compare USD/MYR and SGD/MYR from 2020 to 2025.",
        "ms": "Bandingkan USD/MYR dan SGD/MYR dari 2020 hingga 2025.",
    },
    {
        "en": "Show the mobile banking transaction trend.",
        "ms": "Tunjukkan trend transaksi perbankan mudah alih.",
    },
    {"en": "Apakah maksud SRR?", "ms": "Apakah maksud SRR?"},
]


def _base(language: str) -> dict[str, Any]:
    return {
        "detected_language": language,
        "snapshot_id": get_snapshot_info()["snapshot_id"],
    }


def _choices_from_candidates(candidates: list[SeriesCandidate]) -> list[dict[str, Any]]:
    seen = set()
    options = []
    for candidate in candidates:
        key = (candidate.dataset["id"], candidate.series["id"])
        if key in seen:
            continue
        seen.add(key)
        options.append(
            {
                "label": {
                    "en": f"{candidate.series['label']['en']} — {candidate.dataset['title']['en']}",
                    "ms": f"{candidate.series['label']['ms']} — {candidate.dataset['title']['ms']}",
                },
                "question": {
                    "en": f"Show {candidate.series['label']['en']} from {candidate.dataset['title']['en']}",
                    "ms": f"Tunjukkan {candidate.series['label']['ms']} daripada {candidate.dataset['title']['ms']}",
                },
            }
        )
        if len(options) >= 4:
            break
    return options


def _suggestion_choices() -> list[dict[str, Any]]:
    return [{"label": question, "question": question} for question in SUGGESTED_QUESTIONS]


def build_clarify(candidates: list[SeriesCandidate], language: str) -> dict[str, Any]:
    return {
        **_base(language),
        "status": "clarify",
        "intent": "clarify",
        "answer_blocks": [
            {
                "type": "headline",
                "text": {
                    "en": "Which series do you mean?",
                    "ms": "Siri mana yang anda maksudkan?",
                },
            },
            {
                "type": "paragraph",
                "text": {
                    "en": "Your question matches more than one registered series. Choose one to continue, or add the dataset name and period.",
                    "ms": "Soalan anda sepadan dengan lebih daripada satu siri berdaftar. Pilih satu untuk meneruskan, atau tambahkan nama set data dan tempoh.",
                },
            },
            {"type": "choices", "options": _choices_from_candidates(candidates)},
        ],
        "sources": [],
        "warnings": [],
        "query_plan": None,
        "context": None,
    }


def build_unsupported(language: str, detail: dict[str, str] | None = None) -> dict[str, Any]:
    return {
        **_base(language),
        "status": "unsupported",
        "intent": "unsupported",
        "answer_blocks": [
            {
                "type": "headline",
                "text": {
                    "en": "I can’t answer that from the validated data",
                    "ms": "Saya tidak dapat menjawabnya daripada data yang disahkan",
                },
            },
            {
                "type": "paragraph",
                "text": detail
                or {
                    "en": "TanyaEkonomi answers questions about the validated Bank Negara Malaysia datasets in this snapshot. It does not provide forecasts, personalised financial advice, or data that is not in the snapshot. Try one of these:",
                    "ms": "TanyaEkonomi menjawab soalan tentang set data Bank Negara Malaysia yang disahkan dalam snapshot ini. Ia tidak memberikan ramalan, nasihat kewangan peribadi, atau data yang tiada dalam snapshot. Cuba salah satu daripada ini:",
                },
            },
            {"type": "choices", "options": _suggestion_choices()},
            {
                "type": "links",
                "items": [
                    {
                        "label": {
                            "en": "Browse validated datasets",
                            "ms": "Semak imbas set data disahkan",
                        },
                        "href": "/datasets",
                        "description": {
                            "en": "See coverage, variables, status and official sources.",
                            "ms": "Lihat liputan, pemboleh ubah, status dan sumber rasmi.",
                        },
                    },
                    {
                        "label": {"en": "About TanyaEkonomi", "ms": "Tentang TanyaEkonomi"},
                        "href": "/about",
                        "description": {
                            "en": "Scope, architecture and limitations.",
                            "ms": "Skop, seni bina dan had.",
                        },
                    },
                ],
            },
        ],
        "sources": [],
        "warnings": [],
        "query_plan": None,
        "context": None,
    }


def build_discover(input_text: str, language: str) -> dict[str, Any]:
    candidates = [
        candidate
        for candidate in resolve_dataset_candidates(input_text)
        if candidate["dataset"].get("queryable")
    ]
    selected = (
        [candidate["dataset"] for candidate in candidates]
        if candidates
        else [dataset for dataset in datasets() if dataset.get("queryable")]
    )
    seen = set()
    shown = []
    for dataset in selected:
        if dataset["id"] in seen:
            continue
        seen.add(dataset["id"])
        shown.append(dataset)
    links = [
        {
            "label": dataset["title"],
            "href": f"/datasets/{dataset['id']}",
            "description": dataset["description"],
        }
        for dataset in shown
    ]
    default_choices = []
    for dataset in shown[:3]:
        series = next(
            (item for item in dataset["series"] if item.get("default")),
            dataset["series"][0] if dataset["series"] else None,
        )
        if series is None:
            continue
        default_choices.append(
            {
                "label": series["label"],
                "question": {
                    "en": f"Show {series['label']['en']} from {dataset['title']['en']}",
                    "ms": f"Tunjukkan {series['label']['ms']} daripada {dataset['title']['ms']}",
                },
            }
        )
    count = len(shown)
    return {
        **_base(language),
        "status": "ok",
        "intent": "discover",
        "answer_blocks": [
            {
                "type": "headline",
                "text": {
                    "en": "Matching validated datasets" if candidates else "Validated datasets in this snapshot",
                    "ms": "Set data disahkan yang sepadan" if candidates else "Set data disahkan dalam snapshot ini",
                },
            },
            {
                "type": "paragraph",
                "text": {
                    "en": f"{count} dataset(s) match “{input_text.strip()}”. Each dataset page lists coverage, variables, units, methodology, provenance and official download links.",
                    "ms": f"{count} set data sepadan dengan “{input_text.strip()}”. Setiap halaman set data menyenaraikan liputan, pemboleh ubah, unit, metodologi, sumber dan pautan muat turun rasmi.",
                },
            },
            {"type": "links", "items": links},
            {
                "type": "choices",
                "options": default_choices or _suggestion_choices(),
            },
            {
                "type": "note",
                "tone": "info",
                "text": {
                    "en": "Catalogue entries marked “discovered” are listed for transparency but are not queryable until reviewed and validated.",
                    "ms": "Entri katalog yang ditanda “ditemui” disenaraikan untuk ketelusan tetapi tidak boleh ditanya sehingga disemak dan disahkan.",
                },
            },
        ],
        "sources": [],
        "warnings": [],
        "query_plan": None,
        "context": None,
    }


def build_glossary_answer(entry_id: str, language: str) -> dict[str, Any] | None:
    entry = glossary_by_id().get(entry_id)
    if entry is None:
        return None
    dataset = get_dataset(entry["datasetId"]) if entry.get("datasetId") else None
    series = (
        get_series(entry["datasetId"], entry["seriesId"])
        if entry.get("datasetId") and entry.get("seriesId")
        else None
    )
    sources = [get_source_ref(dataset["id"])] if dataset else []
    choices = []
    if dataset and series:
        choices.append(
            {
                "label": {
                    "en": f"Show the latest {series['label']['en']}",
                    "ms": f"Tunjukkan {series['label']['ms']} terkini",
                },
                "question": {
                    "en": f"Show the latest {series['label']['en']}",
                    "ms": f"Tunjukkan {series['label']['ms']} terkini",
                },
            }
        )
        choices.append(
            {
                "label": {
                    "en": f"Show the {series['label']['en']} trend",
                    "ms": f"Tunjukkan trend {series['label']['ms']}",
                },
                "question": {
                    "en": f"Show the {series['label']['en']} trend since 2000",
                    "ms": f"Tunjukkan trend {series['label']['ms']} sejak 2000",
                },
            }
        )
    for related in entry.get("related", []):
        related_entry = glossary_by_id().get(related)
        if related_entry:
            choices.append(
                {
                    "label": related_entry["term"],
                    "question": {
                        "en": f"What is {related_entry['term']['en']}?",
                        "ms": f"Apakah {related_entry['term']['ms']}?",
                    },
                }
            )
    blocks = [
        {"type": "headline", "text": entry["term"]},
        {"type": "paragraph", "text": entry["definition"]},
        {
            "type": "note",
            "tone": "info",
            "text": {
                "en": "This is an educational definition from the curated glossary. It is not personalised financial or investment advice.",
                "ms": "Ini definisi pendidikan daripada glosari terpilih. Ia bukan nasihat kewangan atau pelaburan peribadi.",
            },
        },
    ]
    if choices:
        blocks.append({"type": "choices", "options": choices[:4]})
    if dataset:
        blocks.append(
            {
                "type": "links",
                "items": [
                    {
                        "label": dataset["title"],
                        "href": f"/datasets/{dataset['id']}",
                        "description": dataset["description"],
                    }
                ],
            }
        )
    return {
        **_base(language),
        "status": "ok",
        "intent": "glossary",
        "answer_blocks": blocks,
        "sources": sources,
        "warnings": [],
        "query_plan": None,
        "context": None,
    }


def _resolve_for_question(
    question: str, context: dict[str, Any] | None
) -> dict[str, Any] | None:
    resolution = resolve_series(question)
    if resolution["status"] == "ambiguous":
        return {"clarify": resolution["candidates"]}
    if resolution["status"] == "resolved":
        primary = resolution["primary"]
        return {
            "series": [
                {
                    "dataset_id": primary.dataset["id"],
                    "series_id": primary.series["id"],
                }
            ],
            "candidate": primary,
        }
    if context and context.get("series") and is_refinement(question):
        first = context["series"][0]
        dataset = get_dataset(first["dataset_id"])
        series = get_series(first["dataset_id"], first["series_id"])
        if dataset and series:
            return {
                "series": context["series"],
                "candidate": SeriesCandidate(
                    dataset=dataset,
                    series=series,
                    score=1.0,
                    matched="context",
                    dataset_only=False,
                ),
            }
    return None


def _merge_range(
    extracted: Any, context: dict[str, Any] | None, question: str
) -> tuple[str | None, str | None]:
    if extracted.explicit:
        return extracted.start, extracted.end
    if context and is_refinement(question):
        return context.get("start_date"), context.get("end_date")
    return None, None


def _wants_index(question: str) -> bool:
    return re.search(
        r"\b(index|indexed|normalise|normalize|relative|indeks|dinormalkan)\b",
        normalize(question),
    ) is not None


def _plan_for_single(
    operation: str,
    series: list[dict[str, Any]],
    question: str,
    frequency: str,
    context: dict[str, Any] | None,
) -> dict[str, Any]:
    extracted = extract_range(question, frequency)
    start, end = _merge_range(extracted, context, question)
    final_operation = "latest" if operation == "value_at" and not extracted.explicit else operation
    return make_plan(final_operation, series, start, end)


def _handle_series(
    question: str,
    intent: str,
    context: dict[str, Any] | None,
    language: str,
) -> dict[str, Any]:
    resolved = _resolve_for_question(question, context)
    if resolved is None:
        return build_unsupported(language)
    if "clarify" in resolved:
        return build_clarify(resolved["clarify"], language)
    operation = (
        "latest"
        if intent in ("glossary", "discover", "unsupported")
        else intent
    )
    plan = _plan_for_single(
        operation,
        resolved["series"],
        question,
        resolved["candidate"].dataset["frequency"],
        context,
    )
    try:
        execution = execute_plan(plan)
        built = build_query_answer(execution, plan["operation"])
        return {
            **_base(language),
            "status": "ok",
            "intent": plan["operation"],
            "answer_blocks": built["answer_blocks"],
            "sources": built["sources"],
            "warnings": built["warnings"],
            "query_plan": plan,
            "context": {**built["context"], "detected_language": language},
        }
    except QueryError as error:
        return _build_query_error(error, language)
    except Exception:
        return _build_query_error(None, language)


def _handle_compare(
    question: str, context: dict[str, Any] | None, language: str
) -> dict[str, Any]:
    parts = split_comparison(question)
    left: SeriesCandidate | None = None
    right: SeriesCandidate | None = None

    if not parts and context and context.get("series"):
        follow_up = re.match(
            r"^\s*(?:compare|bandingkan)\s+(?:(?:that|this|it)\s+)?(?:(?:with|dengan|terhadap)\s+)?(.+)$",
            question,
            re.IGNORECASE,
        )
        if follow_up:
            resolution = resolve_series(follow_up.group(1))
            if resolution["status"] == "resolved":
                first = context["series"][0]
                dataset = get_dataset(first["dataset_id"])
                series = get_series(first["dataset_id"], first["series_id"])
                if dataset and series:
                    left = SeriesCandidate(
                        dataset=dataset,
                        series=series,
                        score=1.0,
                        matched="context",
                        dataset_only=False,
                    )
                    right = resolution["primary"]

    if parts:
        left_resolution = resolve_series(parts[0])
        right_resolution = resolve_series(parts[1])
        if left_resolution["status"] == "resolved":
            left = left_resolution["primary"]
        if right_resolution["status"] == "resolved":
            right = right_resolution["primary"]
        if context and context.get("series"):
            first = context["series"][0]
            dataset = get_dataset(first["dataset_id"])
            series = get_series(first["dataset_id"], first["series_id"])
            if dataset and series:
                context_candidate = SeriesCandidate(
                    dataset=dataset,
                    series=series,
                    score=1.0,
                    matched="context",
                    dataset_only=False,
                )
                if left is None and right is not None and right.series["id"] != series["id"]:
                    left = context_candidate
                if right is None and left is not None and left.series["id"] != series["id"]:
                    right = context_candidate
    if parts and (left is None or right is None):
        missing_text = parts[0] if left is None else parts[1]
        candidates = resolve_series_candidates(missing_text)
        if candidates:
            return build_clarify(candidates, language)
        return build_unsupported(
            language,
            {
                "en": "I couldn’t resolve one side of that comparison. Try naming both series explicitly, for example: “Compare USD/MYR and SGD/MYR”.",
                "ms": "Saya tidak dapat menyelesaikan satu bahagian perbandingan itu. Cuba namakan kedua-dua siri secara jelas, contohnya: “Bandingkan USD/MYR dan SGD/MYR”.",
            },
        )
    if left is None or right is None:
        candidates = [
            candidate
            for candidate in resolve_series_candidates(question)
            if candidate.score > 0.4
        ]
        distinct = []
        seen = set()
        for candidate in candidates:
            key = (candidate.dataset["id"], candidate.series["id"])
            if key in seen:
                continue
            seen.add(key)
            distinct.append(candidate)
        if left is None:
            left = distinct[0] if distinct else None
        if right is None:
            right = next((candidate for candidate in distinct if candidate is not left), None)
    if left is None or right is None:
        candidates = resolve_series_candidates(question)
        if candidates:
            return build_clarify(candidates, language)
        return build_unsupported(
            language,
            {
                "en": "I couldn’t resolve two compatible series for that comparison. Try naming both series explicitly, for example: “Compare OPR and SRR”.",
                "ms": "Saya tidak dapat menyelesaikan dua siri yang setanding untuk perbandingan itu. Cuba namakan kedua-dua siri secara jelas, contohnya: “Bandingkan OPR dan SRR”.",
            },
        )
    if left.dataset["id"] == right.dataset["id"] and left.series["id"] == right.series["id"]:
        return build_clarify([left, *resolve_series_candidates(question)[1:]], language)
    extracted = extract_range(question, left.dataset["frequency"])
    start, end = _merge_range(extracted, context, question)
    plan = make_plan(
        "compare",
        [
            {"dataset_id": left.dataset["id"], "series_id": left.series["id"]},
            {"dataset_id": right.dataset["id"], "series_id": right.series["id"]},
        ],
        start,
        end,
        _wants_index(question),
    )
    try:
        execution = execute_plan(plan)
        built = build_query_answer(execution, "compare")
        return {
            **_base(language),
            "status": "ok",
            "intent": "compare",
            "answer_blocks": built["answer_blocks"],
            "sources": built["sources"],
            "warnings": built["warnings"],
            "query_plan": plan,
            "context": {**built["context"], "detected_language": language},
        }
    except QueryError as error:
        return _build_query_error(error, language)
    except Exception:
        return _build_query_error(None, language)


def _build_query_error(error: QueryError | None, language: str) -> dict[str, Any]:
    detail = (
        error.localized
        if error
        else {
            "en": "The analytical query could not be completed. Please rephrase the question or choose a validated dataset.",
            "ms": "Pertanyaan analitik tidak dapat diselesaikan. Sila ubah soalan atau pilih set data yang disahkan.",
        }
    )
    return {
        **_base(language),
        "status": "error",
        "intent": "unsupported",
        "answer_blocks": [
            {
                "type": "headline",
                "text": {
                    "en": "I couldn’t compute that answer",
                    "ms": "Saya tidak dapat mengira jawapan itu",
                },
            },
            {"type": "paragraph", "text": detail},
            {"type": "choices", "options": _suggestion_choices()},
        ],
        "sources": [],
        "warnings": [],
        "query_plan": None,
        "context": None,
    }


def handle_chat(request: dict[str, Any]) -> dict[str, Any]:
    messages = request.get("messages", [])
    user_messages = [message for message in messages if message.get("role") == "user"]
    question = user_messages[-1]["content"].strip() if user_messages else ""
    requested_language = request.get("language", "auto")
    language = (
        requested_language
        if requested_language in ("en", "ms")
        else detect_language(question)
    )
    if not question:
        return build_unsupported(
            language,
            {
                "en": "Please type a question about a validated dataset.",
                "ms": "Sila taip soalan tentang set data yang disahkan.",
            },
        )
    intent = classify_intent(question)
    if intent == "unsupported":
        return build_unsupported(language)
    if intent == "discover":
        return build_discover(question, language)
    if intent == "glossary":
        matches = resolve_glossary(question)
        if matches:
            answer = build_glossary_answer(matches[0]["entry"]["id"], language)
            if answer:
                return answer
    if intent == "compare":
        return _handle_compare(question, request.get("context"), language)
    return _handle_series(question, intent, request.get("context"), language)
