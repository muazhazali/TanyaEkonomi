from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = Path(os.environ.get("TANYAEKONOMI_DATA_DIR", ROOT / "data")).resolve()

ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.environ.get(
        "TANYAEKONOMI_ALLOWED_ORIGINS", "http://localhost:3000"
    ).split(",")
    if origin.strip()
]

MAX_QUESTION_CHARS = int(os.environ.get("TANYAEKONOMI_MAX_QUESTION_CHARS", "2000"))
MAX_MESSAGES = int(os.environ.get("TANYAEKONOMI_MAX_MESSAGES", "12"))
MAX_BODY_BYTES = int(os.environ.get("TANYAEKONOMI_MAX_BODY_BYTES", "32768"))
MAX_RESULT_ROWS = int(os.environ.get("TANYAEKONOMI_MAX_RESULT_ROWS", "5000"))
MAX_TABLE_ROWS = int(os.environ.get("TANYAEKONOMI_MAX_TABLE_ROWS", "24"))
MAX_EXPORT_ROWS = int(os.environ.get("TANYAEKONOMI_MAX_EXPORT_ROWS", "50000"))
MAX_EXPORT_BYTES = int(os.environ.get("TANYAEKONOMI_MAX_EXPORT_BYTES", "5242880"))
MAX_CHART_POINTS = int(os.environ.get("TANYAEKONOMI_MAX_CHART_POINTS", "500"))

RATE_LIMIT_PER_MINUTE = int(
    os.environ.get("TANYAEKONOMI_RATE_LIMIT_PER_MINUTE", "10")
)
RATE_LIMIT_PER_DAY = int(os.environ.get("TANYAEKONOMI_RATE_LIMIT_PER_DAY", "50"))
MAX_CONCURRENCY = int(os.environ.get("TANYAEKONOMI_MAX_CONCURRENCY", "4"))
RATE_LIMIT_DISABLED = os.environ.get("TANYAEKONOMI_RATE_LIMIT_DISABLED", "0") == "1"
TRUST_PROXY = os.environ.get("TANYAEKONOMI_TRUST_PROXY", "0") == "1"
