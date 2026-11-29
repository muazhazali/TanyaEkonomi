"use client";

import { LText, T } from "./bilingual";
import { ExternalLinkIcon } from "./icons";
import { useLang } from "./theme-language";
import { formatTimestamp } from "@/lib/format";
import type { SourceRef } from "@/lib/types";

export function SourceList({ sources }: { sources: SourceRef[] }) {
  const lang = useLang();
  if (sources.length === 0) return null;

  return (
    <section className="rounded-lg border border-border bg-surface p-4" aria-label="Sources">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
        <T en="Sources and provenance" ms="Sumber dan asal usul" />
      </h3>
      <ul className="mt-3 space-y-4">
        {sources.map((source) => (
          <li key={source.dataset_id} className="text-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-medium">
                  <LText text={source.title} />
                </p>
                <p className="text-xs text-muted">
                  {source.source} ·{" "}
                  <T en="data as of" ms="data setakat" />{" "}
                  {formatTimestamp(source.data_as_of, lang)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-muted hover:text-foreground"
                >
                  <T en="Dataset page" ms="Halaman set data" />
                  <ExternalLinkIcon className="h-3 w-3" />
                </a>
                <a
                  href={source.terms_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-1 text-muted hover:text-foreground"
                >
                  <T en="Terms of Use" ms="Terma Penggunaan" />
                  <ExternalLinkIcon className="h-3 w-3" />
                </a>
              </div>
            </div>
            <p className="mt-1.5 text-xs leading-5 text-muted">
              <LText text={source.citation} />
            </p>
            <p className="mt-1 font-mono text-[10px] text-muted">
              <T en="Snapshot" ms="Snapshot" />: {source.snapshot_id}
              {source.last_updated
                ? ` · ${lang === "ms" ? "dikemas kini" : "last updated"} ${formatTimestamp(source.last_updated, lang)}`
                : ""}
            </p>
            {source.transformation ? (
              <p className="mt-1 text-xs leading-5 text-warning">
                <T en="Transformation" ms="Transformasi" />:{" "}
                <LText text={source.transformation} />
              </p>
            ) : null}
          </li>
        ))}
      </ul>
      <p className="mt-4 border-t border-border pt-3 text-[11px] leading-5 text-muted">
        <T
          en="Source: Bank Negara Malaysia. Data and information are subject to Terms of Use for BNM Datasets. TanyaEkonomi is independent and is not endorsed by BNM."
          ms="Sumber: Bank Negara Malaysia. Data dan maklumat tertakluk kepada Terma Penggunaan untuk Set Data BNM. TanyaEkonomi adalah bebas dan tidak disokong oleh BNM."
        />
      </p>
    </section>
  );
}
