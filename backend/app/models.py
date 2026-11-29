from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

ISO_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
IDENTIFIER = re.compile(r"^[a-z0-9_]{1,64}$")
OPERATIONS = Literal[
    "latest",
    "value_at",
    "trend",
    "stats",
    "compare",
    "last_change",
]


class SeriesRef(BaseModel):
    model_config = ConfigDict(extra="forbid")
    dataset_id: str = Field(pattern=IDENTIFIER.pattern, max_length=64)
    series_id: str = Field(pattern=IDENTIFIER.pattern, max_length=64)


class ConversationContext(BaseModel):
    model_config = ConfigDict(extra="forbid")
    series: list[SeriesRef] = Field(default_factory=list, max_length=4)
    start_date: str | None = None
    end_date: str | None = None
    operation: str | None = Field(default=None, max_length=32)
    detected_language: Literal["en", "ms"] | None = None

    @field_validator("start_date", "end_date")
    @classmethod
    def _date_format(cls, value: str | None) -> str | None:
        if value is not None and not ISO_DATE.match(value):
            raise ValueError("Dates must use YYYY-MM-DD")
        return value


class ChatMessage(BaseModel):
    model_config = ConfigDict(extra="forbid")
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


class ChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    messages: list[ChatMessage] = Field(min_length=1, max_length=12)
    language: Literal["auto", "en", "ms"] = "auto"
    context: ConversationContext | None = None


class QueryPlan(BaseModel):
    model_config = ConfigDict(extra="forbid")
    operation: OPERATIONS
    series: list[SeriesRef] = Field(min_length=1, max_length=4)
    start_date: str | None = None
    end_date: str | None = None
    normalize: bool = False
    limit: int = Field(default=5000, ge=1, le=50000)

    @field_validator("start_date", "end_date")
    @classmethod
    def _date_format(cls, value: str | None) -> str | None:
        if value is not None and not ISO_DATE.match(value):
            raise ValueError("Dates must use YYYY-MM-DD")
        return value

    @field_validator("series")
    @classmethod
    def _comparison_series(cls, value: list[SeriesRef], info):  # type: ignore[no-untyped-def]
        operation = info.data.get("operation")
        if operation == "compare" and len(value) < 2:
            raise ValueError("A comparison needs at least two series")
        return value


class QueryRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    plan: QueryPlan


class ExportRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    plan: QueryPlan
