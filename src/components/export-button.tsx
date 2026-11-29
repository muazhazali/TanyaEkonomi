"use client";

import { useState } from "react";

import { T } from "./bilingual";
import { DownloadIcon } from "./icons";
import type { QueryPlan } from "@/lib/types";

function sessionId(): string {
  try {
    const existing = localStorage.getItem("tanyaekonomi-session");
    if (existing) return existing;
    const created = crypto.randomUUID();
    localStorage.setItem("tanyaekonomi-session", created);
    return created;
  } catch {
    return "anonymous";
  }
}

export function ExportButton({ plan }: { plan: QueryPlan }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function download() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/export", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-session-id": sessionId(),
        },
        body: JSON.stringify({ plan }),
      });
      if (!response.ok) {
        let message = "Export failed.";
        try {
          const payload = (await response.json()) as {
            error?: { message?: string };
          };
          message = payload.error?.message ?? message;
        } catch {
          // Keep the generic message.
        }
        throw new Error(message);
      }
      const blob = await response.blob();
      const disposition = response.headers.get("content-disposition") ?? "";
      const match = disposition.match(/filename="?([^";]+)"?/i);
      const filename = match?.[1] ?? "tanyaekonomi-export.csv";
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Export failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={download}
        disabled={busy}
        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-muted transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60"
      >
        <DownloadIcon className="h-3.5 w-3.5" />
        {busy ? (
          <T en="Preparing CSV…" ms="Menyediakan CSV…" />
        ) : (
          <T en="Download CSV" ms="Muat turun CSV" />
        )}
      </button>
      {error ? (
        <p className="max-w-xs text-xs text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
