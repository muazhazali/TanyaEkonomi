from __future__ import annotations

import json
from typing import Any

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def headers(name: str) -> dict[str, str]:
    return {"x-session-id": f"pytest-{name}"}


def final_payload(text: str) -> dict[str, Any]:
    for block in text.split("\n\n"):
        lines = [line for line in block.splitlines() if line.strip()]
        event = next(
            (line[len("event:") :].strip() for line in lines if line.startswith("event:")),
            None,
        )
        data = "\n".join(
            line[len("data:") :].strip() for line in lines if line.startswith("data:")
        )
        if event == "final":
            return json.loads(data)
    raise AssertionError(f"No final SSE event in response:\n{text[:500]}")


def test_health() -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["datasets"] >= 8
    assert "snapshot_id" in payload


def test_dataset_list_and_detail() -> None:
    listing = client.get("/api/v1/datasets", params={"q": "opr"})
    assert listing.status_code == 200
    payload = listing.json()
    assert payload["total"] >= 1
    assert any(item["id"] == "opr_decisions" for item in payload["items"])

    detail = client.get("/api/v1/datasets/opr_decisions")
    assert detail.status_code == 200
    assert detail.json()["dataset"]["id"] == "opr_decisions"
    assert detail.json()["source"]["dataset_id"] == "opr_decisions"


def test_dataset_not_found() -> None:
    response = client.get("/api/v1/datasets/not_a_dataset")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"


def test_chat_sse() -> None:
    response = client.post(
        "/api/v1/chat",
        json={
            "messages": [{"role": "user", "content": "What is the latest OPR?"}],
            "language": "en",
        },
        headers=headers("chat"),
    )
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/event-stream")
    payload = final_payload(response.text)
    assert payload["status"] == "ok"
    assert payload["intent"] == "latest"
    assert "2.75%" in payload["answer_blocks"][0]["text"]["en"]
    assert payload["request_id"]
    assert payload["timing_ms"] >= 0


def test_query_endpoint() -> None:
    response = client.post(
        "/api/v1/query",
        json={
            "plan": {
                "operation": "trend",
                "series": [{"dataset_id": "opr_decisions", "series_id": "opr"}],
                "start_date": "2020-01-01",
                "end_date": None,
                "normalize": False,
                "limit": 5000,
            }
        },
        headers=headers("query"),
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["series"][0]["statistics"]["last"]["value"] == 2.75
    assert payload["chart_specs"][0]["type"] == "step"
    assert payload["sources"][0]["dataset_id"] == "opr_decisions"


def test_export_endpoint() -> None:
    response = client.post(
        "/api/v1/export",
        json={
            "plan": {
                "operation": "trend",
                "series": [{"dataset_id": "opr_decisions", "series_id": "opr"}],
                "start_date": "2020-01-01",
                "end_date": "2020-12-31",
                "normalize": False,
                "limit": 5000,
            }
        },
        headers=headers("export"),
    )
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    assert "dataset_id,dataset_title,series_id" in response.text.splitlines()[0]
    assert "Bank Negara Malaysia" in response.text
    assert "2020-03-03,2.5" in response.text


def test_validation_rejects_unknown_fields() -> None:
    response = client.post(
        "/api/v1/chat",
        json={
            "messages": [{"role": "user", "content": "Hello"}],
            "unexpected": True,
        },
        headers=headers("validation"),
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_request"


def test_query_rejects_unregistered_series_identifier() -> None:
    response = client.post(
        "/api/v1/query",
        json={
            "plan": {
                "operation": "latest",
                "series": [
                    {"dataset_id": "opr_decisions", "series_id": "opr; DROP TABLE"}
                ],
            }
        },
        headers=headers("injection"),
    )
    assert response.status_code == 422


def test_unknown_json_field_is_rejected() -> None:
    response = client.post(
        "/api/v1/query",
        json={"plan": {"operation": "latest", "series": [], "sql": "DROP TABLE"}},
        headers=headers("sql"),
    )
    assert response.status_code == 422
