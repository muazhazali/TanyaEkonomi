import { createHash } from "node:crypto";

const PER_MINUTE = Number(process.env.TANYAEKONOMI_RATE_LIMIT_PER_MINUTE ?? 10);
const PER_DAY = Number(process.env.TANYAEKONOMI_RATE_LIMIT_PER_DAY ?? 50);
const MAX_CONCURRENCY = Number(process.env.TANYAEKONOMI_MAX_CONCURRENCY ?? 4);
const DISABLED = process.env.TANYAEKONOMI_RATE_LIMIT_DISABLED === "1";
const TRUST_PROXY = process.env.TANYAEKONOMI_TRUST_PROXY === "1";

type Bucket = {
  minute: number[];
  day: number[];
};

const buckets = new Map<string, Bucket>();
let active = 0;

export type LimitResult = {
  allowed: boolean;
  remainingMinute: number;
  remainingDay: number;
  retryAfter: number;
};

function prune(values: number[], cutoff: number) {
  while (values.length > 0 && values[0] < cutoff) values.shift();
}

export function clientKey(request: Request): string {
  const session = request.headers.get("x-session-id") ?? "";
  const forwarded = TRUST_PROXY ? request.headers.get("x-forwarded-for") ?? "" : "";
  const ip = forwarded.split(",")[0]?.trim() ?? "";
  return createHash("sha256").update(`${session}|${ip}`).digest("hex");
}

export function checkLimit(key: string): LimitResult {
  if (DISABLED) {
    return { allowed: true, remainingMinute: PER_MINUTE, remainingDay: PER_DAY, retryAfter: 0 };
  }
  const now = Date.now();
  const bucket = buckets.get(key) ?? { minute: [], day: [] };
  prune(bucket.minute, now - 60_000);
  prune(bucket.day, now - 86_400_000);
  if (bucket.minute.length >= PER_MINUTE) {
    buckets.set(key, bucket);
    return {
      allowed: false,
      remainingMinute: 0,
      remainingDay: Math.max(0, PER_DAY - bucket.day.length),
      retryAfter: Math.max(1, Math.ceil((60_000 - (now - bucket.minute[0])) / 1000)),
    };
  }
  if (bucket.day.length >= PER_DAY) {
    buckets.set(key, bucket);
    return {
      allowed: false,
      remainingMinute: Math.max(0, PER_MINUTE - bucket.minute.length),
      remainingDay: 0,
      retryAfter: Math.max(1, Math.ceil((86_400_000 - (now - bucket.day[0])) / 1000)),
    };
  }
  bucket.minute.push(now);
  bucket.day.push(now);
  buckets.set(key, bucket);
  if (buckets.size > 10_000) {
    for (const [storedKey, stored] of buckets) {
      if (stored.day[stored.day.length - 1] < now - 86_400_000) buckets.delete(storedKey);
    }
  }
  return {
    allowed: true,
    remainingMinute: PER_MINUTE - bucket.minute.length,
    remainingDay: PER_DAY - bucket.day.length,
    retryAfter: 0,
  };
}

export function limitHeaders(result: LimitResult): Record<string, string> {
  return {
    "x-ratelimit-remaining-minute": String(result.remainingMinute),
    "x-ratelimit-remaining-day": String(result.remainingDay),
  };
}

export function acquireConcurrency(): boolean {
  if (DISABLED) return true;
  if (active >= MAX_CONCURRENCY) return false;
  active += 1;
  return true;
}

export function releaseConcurrency(): void {
  if (DISABLED) return;
  active = Math.max(0, active - 1);
}
