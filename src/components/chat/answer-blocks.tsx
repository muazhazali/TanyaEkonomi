"use client";

import Link from "next/link";

import { DataTable } from "@/components/data-table";
import { LText, T } from "@/components/bilingual";
import { SeriesChart } from "@/components/charts/series-chart";
import { AlertIcon, ArrowRightIcon, InfoIcon } from "@/components/icons";
import { SourceList } from "@/components/source-list";
import { useLang } from "@/components/theme-language";
import type {
  AnswerBlock,
  LocalizedText,
  SourceRef,
} from "@/lib/types";

function WarningList({ warnings }: { warnings: LocalizedText[] }) {
  if (warnings.length === 0) return null;
  return (
    <div className="space-y-2" role="status">
      {warnings.map((warning) => (
        <div
          key={warning.en}
          className="flex gap-2 rounded-lg border border-warning/40 bg-warning-soft p-3 text-xs leading-5 text-warning"
        >
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <LText text={warning} />
          </p>
        </div>
      ))}
    </div>
  );
}

export function AnswerBlocks({
  blocks,
  warnings,
  sources,
  requestId,
  timingMs,
  onAsk,
}: {
  blocks: AnswerBlock[];
  warnings: LocalizedText[];
  sources: SourceRef[];
  requestId?: string;
  timingMs?: number;
  onAsk: (question: string) => void;
}) {
  const lang = useLang();

  return (
    <div className="space-y-4">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "headline":
            return (
              <h2
                key={`headline-${index}`}
                className="text-lg font-semibold leading-snug tracking-tight sm:text-xl"
              >
                <LText text={block.text} />
              </h2>
            );
          case "paragraph":
            return (
              <p key={`paragraph-${index}`} className="text-sm leading-6 text-foreground/90">
                <LText text={block.text} />
              </p>
            );
          case "stats":
            return (
              <dl
                key={`stats-${index}`}
                className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4"
              >
                {block.items.map((item, itemIndex) => (
                  <div
                    key={`${item.label.en}-${itemIndex}`}
                    className="rounded-lg border border-border bg-surface p-3"
                  >
                    <dt className="text-[11px] font-medium uppercase tracking-wide text-muted">
                      <LText text={item.label} />
                    </dt>
                    <dd className="mt-1 text-base font-semibold tabular">
                      <LText text={item.value} />
                    </dd>
                    {item.note ? (
                      <dd className="mt-0.5 text-[11px] text-muted">
                        <LText text={item.note} />
                      </dd>
                    ) : null}
                  </div>
                ))}
              </dl>
            );
          case "chart":
            return (
              <div
                key={`chart-${index}`}
                className="rounded-lg border border-border bg-background p-3 sm:p-4"
              >
                <SeriesChart spec={block.spec} />
              </div>
            );
          case "table":
            return (
              <details
                key={`table-${index}`}
                className="rounded-lg border border-border bg-background p-3 sm:p-4"
                open={block.spec.total_rows <= 12}
              >
                <summary className="cursor-pointer text-sm font-medium">
                  <T en="Accessible data table" ms="Jadual data boleh akses" />
                </summary>
                <div className="mt-3">
                  <DataTable spec={block.spec} />
                </div>
              </details>
            );
          case "choices":
            return (
              <div key={`choices-${index}`} className="space-y-2">
                <p className="text-xs font-medium text-muted">
                  <T en="Continue with" ms="Teruskan dengan" />
                </p>
                <div className="flex flex-col gap-2">
                  {block.options.map((option) => (
                    <button
                      key={option.label.en}
                      type="button"
                      onClick={() => onAsk(option.question[lang])}
                      className="group flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2.5 text-left text-sm transition-colors hover:border-border-strong hover:bg-surface"
                    >
                      <span>
                        <LText text={option.label} />
                      </span>
                      <ArrowRightIcon className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
                    </button>
                  ))}
                </div>
              </div>
            );
          case "links":
            return (
              <div key={`links-${index}`} className="grid gap-2 sm:grid-cols-2">
                {block.items.map((item) => {
                  const external = /^https?:\/\//.test(item.href);
                  const content = (
                    <>
                      <span className="flex items-center justify-between gap-2 text-sm font-medium">
                        <LText text={item.label} />
                        <ArrowRightIcon className="h-4 w-4 shrink-0 text-muted" />
                      </span>
                      {item.description ? (
                        <span className="mt-1 block text-xs leading-5 text-muted">
                          <LText text={item.description} />
                        </span>
                      ) : null}
                    </>
                  );
                  return external ? (
                    <a
                      key={`${item.href}-${item.label.en}`}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-border bg-background p-3 transition-colors hover:border-border-strong hover:bg-surface"
                    >
                      {content}
                    </a>
                  ) : (
                    <Link
                      key={`${item.href}-${item.label.en}`}
                      href={item.href}
                      className="rounded-lg border border-border bg-background p-3 transition-colors hover:border-border-strong hover:bg-surface"
                    >
                      {content}
                    </Link>
                  );
                })}
              </div>
            );
          case "note":
            return (
              <div
                key={`note-${index}`}
                className={`flex gap-2 rounded-lg border p-3 text-xs leading-5 ${
                  block.tone === "warning"
                    ? "border-warning/40 bg-warning-soft text-warning"
                    : "border-border bg-surface text-muted"
                }`}
              >
                {block.tone === "warning" ? (
                  <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <p>
                  <LText text={block.text} />
                </p>
              </div>
            );
          default:
            return null;
        }
      })}

      <WarningList warnings={warnings} />

      {sources.length > 0 ? <SourceList sources={sources} /> : null}

      {requestId ? (
        <p className="font-mono text-[10px] text-muted">
          <T en="Trace" ms="Jejak" />: {requestId}
          {timingMs !== undefined ? ` · ${timingMs} ms` : ""}
        </p>
      ) : null}
    </div>
  );
}
