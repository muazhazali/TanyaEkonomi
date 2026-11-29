from __future__ import annotations

import hashlib
import threading
import time
from collections import deque
from dataclasses import dataclass

from fastapi import Request

from .config import (
    MAX_CONCURRENCY,
    RATE_LIMIT_DISABLED,
    RATE_LIMIT_PER_DAY,
    RATE_LIMIT_PER_MINUTE,
    TRUST_PROXY,
)


@dataclass
class LimitResult:
    allowed: bool
    remaining_minute: int
    remaining_day: int
    retry_after: int


class RateLimiter:
    def __init__(self) -> None:
        self._minute: dict[str, deque[float]] = {}
        self._day: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def _prune(self, entries: deque[float], cutoff: float) -> None:
        while entries and entries[0] < cutoff:
            entries.popleft()

    def allow(self, key: str) -> LimitResult:
        if RATE_LIMIT_DISABLED:
            return LimitResult(True, RATE_LIMIT_PER_MINUTE, RATE_LIMIT_PER_DAY, 0)
        now = time.time()
        minute_cutoff = now - 60
        day_cutoff = now - 86_400
        with self._lock:
            minute = self._minute.setdefault(key, deque())
            day = self._day.setdefault(key, deque())
            self._prune(minute, minute_cutoff)
            self._prune(day, day_cutoff)
            if len(minute) >= RATE_LIMIT_PER_MINUTE:
                retry = max(1, int(60 - (now - minute[0])))
                return LimitResult(False, 0, max(0, RATE_LIMIT_PER_DAY - len(day)), retry)
            if len(day) >= RATE_LIMIT_PER_DAY:
                retry = max(1, int(86_400 - (now - day[0])))
                return LimitResult(False, max(0, RATE_LIMIT_PER_MINUTE - len(minute)), 0, retry)
            minute.append(now)
            day.append(now)
            return LimitResult(
                True,
                RATE_LIMIT_PER_MINUTE - len(minute),
                RATE_LIMIT_PER_DAY - len(day),
                0,
            )

    def reset(self) -> None:
        with self._lock:
            self._minute.clear()
            self._day.clear()


def client_key(request: Request) -> str:
    session = request.headers.get("x-session-id", "")
    if TRUST_PROXY:
        forwarded = request.headers.get("x-forwarded-for", "")
        ip = forwarded.split(",")[0].strip() if forwarded else ""
    else:
        ip = request.client.host if request.client else ""
    material = f"{session}|{ip}".encode("utf-8")
    return hashlib.sha256(material).hexdigest()


limiter = RateLimiter()
concurrency = threading.BoundedSemaphore(MAX_CONCURRENCY)
