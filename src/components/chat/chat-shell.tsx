"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { T } from "@/components/bilingual";
import { AnswerBlocks } from "@/components/chat/answer-blocks";
import {
  ArrowRightIcon,
  ChatIcon,
  DatabaseIcon,
  RetryIcon,
  SendIcon,
  StopIcon,
  TrashIcon,
} from "@/components/icons";
import { useLang } from "@/components/theme-language";
import { formatTimestamp } from "@/lib/format";
import type {
  ChatResponse,
  ConversationContext,
  LocalizedText,
} from "@/lib/types";

const STORAGE_KEY = "tanyaekonomi-chat-v1";
const SESSION_KEY = "tanyaekonomi-session";

type Entry = {
  id: string;
  role: "user" | "assistant";
  content: string;
  response?: ChatResponse;
  error?: string;
  createdAt: number;
};

type Freshness = {
  snapshotId: string;
  generatedAt: string;
  datasetCount: number;
  dataAsOf: string | null;
  latestObservation: string | null;
};

function uid(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
}

function sessionId(): string {
  try {
    const existing = localStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const created = uid();
    localStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    return "anonymous";
  }
}

function summaryOf(response: ChatResponse): string {
  const headline = response.answer_blocks.find((block) => block.type === "headline");
  const paragraph = response.answer_blocks.find((block) => block.type === "paragraph");
  const parts = [];
  if (headline && headline.type === "headline") parts.push(headline.text.en);
  if (paragraph && paragraph.type === "paragraph") parts.push(paragraph.text.en);
  return parts.join(" ").slice(0, 1000);
}

export function ChatShell({
  freshness,
  suggestions,
}: {
  freshness: Freshness;
  suggestions: LocalizedText[];
}) {
  const lang = useLang();
  const pathname = usePathname();
  const [messages, setMessages] = useState<Entry[]>([]);
  const [context, setContext] = useState<ConversationContext | null>(null);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [status, setStatus] = useState<"idle" | "searching" | "querying" | "complete">("idle");
  const [lastQuestion, setLastQuestion] = useState("");
  const [loaded, setLoaded] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const contextRef = useRef<ConversationContext | null>(null);
  const lastHandledQuery = useRef<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          messages?: Entry[];
          context?: ConversationContext | null;
        };
        if (Array.isArray(parsed.messages)) {
          setMessages(parsed.messages.slice(-16));
        }
        if (parsed.context) {
          setContext(parsed.context);
          contextRef.current = parsed.context;
        }
      }
    } catch {
      // Corrupt local history is ignored; the user can clear it.
    }
    setLoaded(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ messages: messages.slice(-16), context }),
      );
    } catch {
      // Local storage may be unavailable or full.
    }
  }, [messages, context, loaded]);

  useEffect(() => {
    contextRef.current = context;
  }, [context]);

  useEffect(() => {
    if (!loaded || pathname !== "/") return;
    const requested = new URLSearchParams(window.location.search).get("q");
    if (requested && lastHandledQuery.current !== requested) {
      lastHandledQuery.current = requested;
      window.history.replaceState({}, "", window.location.pathname);
      void send(requested);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, pathname]);

  useEffect(() => {
    const last = messages[messages.length - 1];
    if (last?.role === "assistant" && last.response) {
      document
        .getElementById(`message-${last.id}`)
        ?.scrollIntoView({ behavior: "auto", block: "start" });
    } else {
      endRef.current?.scrollIntoView({ behavior: "auto", block: "end" });
    }
  }, [messages, streaming]);

  async function send(question: string, appendUser = true) {
    const trimmed = question.trim();
    if (!trimmed || streaming) return;
    setLastQuestion(trimmed);
    setInput("");
    const userEntry: Entry = {
      id: uid(),
      role: "user",
      content: trimmed,
      createdAt: Date.now(),
    };
    const history = appendUser ? [...messages, userEntry] : messages;
    if (appendUser) setMessages(history);
    setStreaming(true);
    setStatus("searching");

    const requestMessages = history
      .filter((entry) => entry.content)
      .slice(-10)
      .map((entry) => ({ role: entry.role, content: entry.content }));

    const controller = new AbortController();
    controllerRef.current = controller;

    try {
      const response = await fetch("/api/v1/chat", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "text/event-stream",
          "x-session-id": sessionId(),
        },
        body: JSON.stringify({
          messages: requestMessages,
          language: "auto",
          context: contextRef.current,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let message = `Request failed (${response.status}).`;
        try {
          const payload = (await response.json()) as {
            error?: { message?: string };
          };
          message = payload.error?.message ?? message;
        } catch {
          // Keep the status-based message.
        }
        throw new Error(message);
      }

      let final: ChatResponse | null = null;
      const contentType = response.headers.get("content-type") ?? "";
      if (contentType.includes("text/event-stream")) {
        const reader = response.body?.getReader();
        if (!reader) throw new Error("The response stream was empty.");
        const decoder = new TextDecoder();
        let buffer = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let boundary = buffer.indexOf("\n\n");
          while (boundary >= 0) {
            const chunk = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);
            boundary = buffer.indexOf("\n\n");
            let event = "message";
            const dataLines: string[] = [];
            for (const line of chunk.split("\n")) {
              if (line.startsWith("event:")) event = line.slice(6).trim();
              else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
            }
            if (dataLines.length === 0) continue;
            const payload = JSON.parse(dataLines.join("\n")) as unknown;
            if (event === "status") {
              const stage = (payload as { stage?: string }).stage;
              if (stage === "searching" || stage === "querying" || stage === "complete") {
                setStatus(stage);
              }
            } else if (event === "final") {
              final = payload as ChatResponse;
            } else if (event === "error") {
              throw new Error(
                (payload as { message?: string }).message ?? "The answer could not be generated.",
              );
            }
          }
        }
      } else {
        final = (await response.json()) as ChatResponse;
      }

      if (!final) throw new Error("The service returned no final answer.");
      const assistant: Entry = {
        id: uid(),
        role: "assistant",
        content: summaryOf(final),
        response: final,
        createdAt: Date.now(),
      };
      setMessages((current) => [...current, assistant]);
      if (final.context) setContext(final.context);
      setStatus("complete");
    } catch (error) {
      const aborted = error instanceof DOMException && error.name === "AbortError";
      const message = aborted
        ? lang === "ms"
          ? "Permintaan dihentikan."
          : "Request stopped."
        : error instanceof Error
          ? error.message
          : "The answer could not be generated.";
      setMessages((current) => [
        ...current,
        {
          id: uid(),
          role: "assistant",
          content: "",
          error: message,
          createdAt: Date.now(),
        },
      ]);
    } finally {
      controllerRef.current = null;
      setStreaming(false);
      setStatus("idle");
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void send(input);
  }

  function stop() {
    controllerRef.current?.abort();
  }

  function retry() {
    if (lastQuestion) void send(lastQuestion, false);
  }

  function clearHistory() {
    const message =
      lang === "ms"
        ? "Kosongkan sejarah sembang dalam pelayar ini?"
        : "Clear the chat history stored in this browser?";
    if (!window.confirm(message)) return;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage failures.
    }
    setMessages([]);
    setContext(null);
    contextRef.current = null;
    setLastQuestion("");
  }

  const placeholder =
    lang === "ms"
      ? "Tanya tentang data kewangan Malaysia…"
      : "Ask about Malaysia's financial data…";

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-5xl px-4 pb-8 pt-6 sm:px-6 sm:pt-9">
      <section className="rounded-xl border border-border bg-surface p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
              <T en="Independent · Bilingual · Source-linked" ms="Bebas · Dwibahasa · Bersumber" />
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              <T
                en="Ask about Malaysia's economy"
                ms="Tanya tentang ekonomi Malaysia"
              />
            </h1>
            <p className="mt-2 text-sm leading-6 text-muted">
              <T
                en="Get verified values, trends and comparisons from a small set of validated Bank Negara Malaysia datasets. Numbers come from deterministic tools, not the language model."
                ms="Dapatkan nilai, trend dan perbandingan yang disahkan daripada set data Bank Negara Malaysia yang telah divalidasi. Nombor datang daripada alat deterministik, bukan model bahasa."
              />
            </p>
          </div>
          <div className="w-full max-w-xs rounded-lg border border-border bg-background p-3 text-xs sm:w-auto">
            <p className="flex items-center gap-1.5 font-semibold">
              <DatabaseIcon className="h-4 w-4 text-accent" />
              <T en="Data freshness" ms="Kesegaran data" />
            </p>
            <dl className="mt-2 space-y-1 text-muted">
              <div className="flex items-baseline justify-between gap-3">
                <dt>
                  <T en="Snapshot" ms="Snapshot" />
                </dt>
                <dd className="font-mono text-[11px]">{freshness.snapshotId}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt>
                  <T en="Latest observation" ms="Pemerhatian terkini" />
                </dt>
                <dd>{freshness.latestObservation ?? "—"}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt>
                  <T en="Validated datasets" ms="Set data disahkan" />
                </dt>
                <dd>{freshness.datasetCount}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt>
                  <T en="Refreshed" ms="Dikemas kini" />
                </dt>
                <dd>{formatTimestamp(freshness.generatedAt, lang)}</dd>
              </div>
            </dl>
            <Link
              href="/datasets"
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
            >
              <T en="Inspect coverage and sources" ms="Semak liputan dan sumber" />
              <ArrowRightIcon className="h-3 w-3" />
            </Link>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion.en}
              type="button"
              onClick={() => void send(suggestion[lang])}
              disabled={streaming}
              className="rounded-full border border-border bg-background px-3 py-1.5 text-xs text-muted transition-colors hover:border-border-strong hover:text-foreground disabled:opacity-60"
            >
              {suggestion[lang]}
            </button>
          ))}
        </div>
      </section>

      <section className="mt-6 space-y-4" aria-busy={streaming}>
        <p className="sr-only" aria-live="polite">
          {!streaming && messages.some((entry) => entry.response)
            ? lang === "ms"
              ? "Jawapan sedia."
              : "Answer ready."
            : ""}
        </p>
        {messages.length === 0 && !streaming ? (
          <div className="rounded-xl border border-dashed border-border bg-background p-6 text-center">
            <ChatIcon className="mx-auto h-8 w-8 text-muted" />
            <p className="mt-3 text-sm font-medium">
              <T
                en="Start with a supported question"
                ms="Mulakan dengan soalan yang disokong"
              />
            </p>
            <p className="mx-auto mt-1 max-w-lg text-xs leading-5 text-muted">
              <T
                en="Try OPR, exchange rates, federal finance, reserves, monetary aggregates, payment channels, Kijang Emas or SRR. Unsupported topics are declined rather than guessed."
                ms="Cuba OPR, kadar pertukaran, kewangan persekutuan, rizab, agregat monetari, saluran pembayaran, Kijang Emas atau SRR. Topik yang tidak disokong akan ditolak, bukan diteka."
              />
            </p>
          </div>
        ) : null}

        {messages.map((entry) =>
          entry.role === "user" ? (
            <div key={entry.id} className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-sm leading-6 text-accent-contrast">
                {entry.content}
              </div>
            </div>
          ) : (
            <article
              key={entry.id}
              id={`message-${entry.id}`}
              className="scroll-mt-20 rounded-xl border border-border bg-background p-4 sm:p-5"
            >
              {entry.error ? (
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex gap-2 text-sm text-danger" role="alert">
                    <ChatIcon className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>{entry.error}</p>
                  </div>
                  {lastQuestion ? (
                    <button
                      type="button"
                      onClick={retry}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-muted hover:text-foreground"
                    >
                      <RetryIcon className="h-3.5 w-3.5" />
                      <T en="Retry" ms="Cuba lagi" />
                    </button>
                  ) : null}
                </div>
              ) : entry.response ? (
                <AnswerBlocks
                  blocks={entry.response.answer_blocks}
                  warnings={entry.response.warnings}
                  sources={entry.response.sources}
                  requestId={entry.response.request_id}
                  timingMs={entry.response.timing_ms}
                  onAsk={(question) => void send(question)}
                />
              ) : null}
            </article>
          ),
        )}

        {streaming ? (
          <div
            className="rounded-xl border border-border bg-background p-4 sm:p-5"
            role="status"
            aria-live="polite"
          >
            <div className="flex items-center gap-3 text-sm text-muted">
              <span
                className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-border border-t-accent"
                aria-hidden="true"
              />
              <span>
                {status === "searching" ? (
                  <T en="Searching validated metadata…" ms="Mencari metadata yang disahkan…" />
                ) : status === "querying" ? (
                  <T en="Running a bounded analytical query…" ms="Menjalankan pertanyaan analitik terbatas…" />
                ) : status === "complete" ? (
                  <T en="Rendering the verified answer…" ms="Memaparkan jawapan yang disahkan…" />
                ) : (
                  <T en="Working…" ms="Sedang memproses…" />
                )}
              </span>
              <button
                type="button"
                onClick={stop}
                className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-muted hover:text-foreground"
              >
                <StopIcon className="h-3.5 w-3.5" />
                <T en="Stop" ms="Henti" />
              </button>
            </div>
          </div>
        ) : null}
        <div ref={endRef} />
      </section>
        </div>
      </div>

      <div className="border-t border-border bg-background">
        <div className="mx-auto w-full max-w-5xl px-4 py-3 sm:px-6">
        <form onSubmit={submit} className="w-full">
          <label htmlFor="chat-input" className="sr-only">
            <T en="Your question" ms="Soalan anda" />
          </label>
          <div className="rounded-xl border border-border bg-background p-2 shadow-sm focus-within:border-border-strong">
            <textarea
              id="chat-input"
              value={input}
              onChange={(event) => setInput(event.target.value.slice(0, 2000))}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void send(input);
                }
              }}
              rows={2}
              maxLength={2000}
              placeholder={placeholder}
              className="min-h-[52px] w-full resize-none bg-transparent px-2 py-1.5 text-sm leading-6 outline-none placeholder:text-muted"
            />
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={clearHistory}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] text-muted hover:text-foreground"
                >
                  <TrashIcon className="h-3.5 w-3.5" />
                  <T en="Clear history" ms="Kosongkan sejarah" />
                </button>
                <span className="text-[11px] text-muted">
                  {input.length > 1800 ? `${input.length}/2000` : ""}
                </span>
              </div>
              {streaming ? (
                <button
                  type="button"
                  onClick={stop}
                  className="inline-flex items-center gap-1.5 rounded-md bg-foreground px-3 py-2 text-xs font-semibold text-background"
                >
                  <StopIcon className="h-4 w-4" />
                  <T en="Stop" ms="Henti" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-2 text-xs font-semibold text-accent-contrast disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <SendIcon className="h-4 w-4" />
                  <T en="Send" ms="Hantar" />
                </button>
              )}
            </div>
          </div>
          <p className="mt-2 text-center text-[10px] leading-4 text-muted">
            <T
              en="Questions are sent to the configured API. Chat history is stored only in this browser. Do not enter sensitive information."
              ms="Soalan dihantar ke API yang dikonfigurasikan. Sejarah sembang disimpan hanya dalam pelayar ini. Jangan masukkan maklumat sensitif."
            />
          </p>
        </form>
        </div>
      </div>
    </div>
  );
}
