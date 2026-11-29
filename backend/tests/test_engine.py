from __future__ import annotations

from app.engine.orchestrator import handle_chat


def ask(question: str, context: dict | None = None) -> dict:
    return handle_chat(
        {
            "messages": [{"role": "user", "content": question}],
            "language": "auto",
            "context": context,
        }
    )


def test_latest_opr() -> None:
    response = ask("What is the latest OPR?")
    assert response["status"] == "ok"
    assert response["intent"] == "latest"
    assert response["query_plan"]["series"][0]["series_id"] == "opr"
    assert "2.75%" in response["answer_blocks"][0]["text"]["en"]
    assert response["sources"][0]["dataset_id"] == "opr_decisions"


def test_last_change() -> None:
    response = ask("When did the OPR last change?")
    assert response["status"] == "ok"
    assert response["intent"] == "last_change"
    assert "9 Jul 2025" in response["answer_blocks"][0]["text"]["en"]
    assert "25 bps" in response["answer_blocks"][1]["text"]["en"]


def test_trend_since_2004() -> None:
    response = ask("Show the OPR trend since 2004.")
    assert response["status"] == "ok"
    assert response["intent"] == "trend"
    assert response["query_plan"]["start_date"] == "2004-01-01"
    chart = next(block for block in response["answer_blocks"] if block["type"] == "chart")
    assert chart["spec"]["type"] == "step"
    assert len(chart["spec"]["series"][0]["points"]) == 142


def test_value_at_annual_revenue() -> None:
    response = ask("What was federal government revenue in 2024?")
    assert response["status"] == "ok"
    assert response["intent"] == "value_at"
    assert response["query_plan"]["start_date"] == "2024-01-01"
    assert response["query_plan"]["end_date"] == "2024-12-31"
    assert "324.62 billion" in response["answer_blocks"][0]["text"]["en"]


def test_comparison_fx() -> None:
    response = ask("Compare USD/MYR and SGD/MYR from 2020 to 2025.")
    assert response["status"] == "ok"
    assert response["intent"] == "compare"
    assert [ref["series_id"] for ref in response["query_plan"]["series"]] == [
        "usd_myr_avg",
        "sgd_myr_avg",
    ]
    chart = next(block for block in response["answer_blocks"] if block["type"] == "chart")
    assert len(chart["spec"]["series"]) == 2


def test_glossary_srr() -> None:
    response = ask("Apakah maksud SRR?")
    assert response["status"] == "ok"
    assert response["intent"] == "glossary"
    assert "Statutory Reserve Requirement" in response["answer_blocks"][0]["text"]["en"]
    assert response["query_plan"] is None


def test_unsupported_topic() -> None:
    response = ask("What is inflation?")
    assert response["status"] == "unsupported"
    assert response["intent"] == "unsupported"
    assert "validated" in response["answer_blocks"][1]["text"]["en"]


def test_context_refinement() -> None:
    first = ask("What is the latest OPR?")
    second = ask("What about 2024?", first["context"])
    assert second["status"] == "ok"
    assert second["intent"] == "value_at"
    assert second["query_plan"]["series"][0]["series_id"] == "opr"
    assert second["query_plan"]["start_date"] == "2024-01-01"


def test_compare_with_follow_up() -> None:
    first = ask("Show the USD/MYR trend.")
    second = ask("Compare with SGD.", first["context"])
    assert second["status"] == "ok"
    assert second["intent"] == "compare"
    assert [ref["series_id"] for ref in second["query_plan"]["series"]] == [
        "usd_myr_avg",
        "sgd_myr_avg",
    ]


def test_stale_warning_uses_full_dataset_latest() -> None:
    response = ask("Compare USD/MYR and SGD/MYR from 2020 to 2025.")
    assert response["warnings"] == []
