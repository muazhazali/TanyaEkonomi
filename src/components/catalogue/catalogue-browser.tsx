"use client";

import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";

import { LText, T } from "@/components/bilingual";
import { ArrowRightIcon, DatabaseIcon, SearchIcon } from "@/components/icons";
import { useLang } from "@/components/theme-language";
import type { DatasetSummary, Frequency, DatasetStatus } from "@/lib/types";

const FREQUENCIES: Frequency[] = [
  "event",
  "monthly",
  "quarterly",
  "annual",
  "daily",
  "snapshot",
];

const STATUSES: DatasetStatus[] = [
  "validated",
  "discovered",
  "stale",
  "quarantined",
  "retired",
];

const frequencyLabels: Record<Frequency, { en: string; ms: string }> = {
  event: { en: "Irregular", ms: "Tidak tetap" },
  monthly: { en: "Monthly", ms: "Bulanan" },
  quarterly: { en: "Quarterly", ms: "Suku tahunan" },
  annual: { en: "Annual", ms: "Tahunan" },
  daily: { en: "Daily", ms: "Harian" },
  snapshot: { en: "Latest only", ms: "Terkini sahaja" },
};

const statusLabels: Record<DatasetStatus, { en: string; ms: string }> = {
  validated: { en: "Queryable", ms: "Boleh ditanya" },
  discovered: { en: "Catalogue only", ms: "Katalog sahaja" },
  stale: { en: "Stale", ms: "Usang" },
  quarantined: { en: "Quarantined", ms: "Dikuarantin" },
  retired: { en: "Retired", ms: "Bersara" },
};

function statusClass(status: DatasetStatus) {
  if (status === "validated") return "border-success/40 bg-success-soft text-success";
  if (status === "discovered") return "border-warning/40 bg-warning-soft text-warning";
  if (status === "quarantined" || status === "stale") {
    return "border-danger/40 bg-danger-soft text-danger";
  }
  return "border-border bg-surface text-muted";
}

export function CatalogueBrowser({
  datasets,
  snapshotId,
  latestObservation,
}: {
  datasets: DatasetSummary[];
  snapshotId: string;
  latestObservation: string | null;
}) {
  const lang = useLang();
  const [q, setQ] = useState("");
  const [topic, setTopic] = useState("");
  const [frequency, setFrequency] = useState("");
  const [status, setStatus] = useState("");
  const deferredQuery = useDeferredValue(q.trim().toLowerCase());

  const topics = useMemo(
    () => [...new Set(datasets.map((dataset) => dataset.topic.en))].sort(),
    [datasets],
  );

  const filtered = useMemo(() => {
    return datasets.filter((dataset) => {
      if (topic && dataset.topic.en !== topic) return false;
      if (frequency && dataset.frequency !== frequency) return false;
      if (status && dataset.status !== status) return false;
      if (!deferredQuery) return true;
      const haystack = [
        dataset.title.en,
        dataset.title.ms,
        dataset.description.en,
        dataset.description.ms,
        dataset.topic.en,
        dataset.topic.ms,
        dataset.subtopic.en,
        dataset.subtopic.ms,
        ...dataset.series.flatMap((series) => [
          series.label.en,
          series.label.ms,
          ...series.aliases,
        ]),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(deferredQuery);
    });
  }, [datasets, deferredQuery, topic, frequency, status]);

  const hasFilters = Boolean(q || topic || frequency || status);
  const validated = datasets.filter((dataset) => dataset.queryable).length;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <div className="max-w-3xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
          <T en="Catalogue" ms="Katalog" />
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          <T en="Validated datasets" ms="Set data disahkan" />
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          <T
            en="Browse the datasets currently supported by TanyaEkonomi. Queryable entries have a validated local snapshot, registered series, units and provenance. Catalogue-only entries are listed for transparency and are not used in answers."
            ms="Semak imbas set data yang kini disokong oleh TanyaEkonomi. Entri yang boleh ditanya mempunyai snapshot setempat yang disahkan, siri berdaftar, unit dan asal usul. Entri katalog sahaja disenaraikan untuk ketelusan dan tidak digunakan dalam jawapan."
          />
        </p>
        <p className="mt-3 font-mono text-[11px] text-muted">
          <T en="Snapshot" ms="Snapshot" />: {snapshotId} · {validated}{" "}
          <T en="queryable" ms="boleh ditanya" /> ·{" "}
          {datasets.length - validated} <T en="catalogue-only" ms="katalog sahaja" />{" "}
          {latestObservation ? `· ${lang === "ms" ? "pemerhatian terkini" : "latest observation"} ${latestObservation}` : ""}
        </p>
      </div>

      <div className="mt-8 rounded-xl border border-border bg-surface p-4">
        <div className="grid gap-3 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <label className="relative block">
            <span className="sr-only">
              <T en="Search datasets" ms="Cari set data" />
            </span>
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder={lang === "ms" ? "Cari set data, siri atau topik…" : "Search datasets, series or topics…"}
              className="h-10 w-full rounded-md border border-border bg-background pl-9 pr-3 text-sm outline-none placeholder:text-muted focus:border-border-strong"
            />
          </label>
          <label className="block">
            <span className="sr-only">
              <T en="Filter by topic" ms="Tapis mengikut topik" />
            </span>
            <select
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus:border-border-strong"
            >
              <option value="">{lang === "ms" ? "Semua topik" : "All topics"}</option>
              {topics.map((item) => {
                const dataset = datasets.find((entry) => entry.topic.en === item);
                return (
                  <option key={item} value={item}>
                    {dataset?.topic[lang] ?? item}
                  </option>
                );
              })}
            </select>
          </label>
          <label className="block">
            <span className="sr-only">
              <T en="Filter by frequency" ms="Tapis mengikut kekerapan" />
            </span>
            <select
              value={frequency}
              onChange={(event) => setFrequency(event.target.value)}
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus:border-border-strong"
            >
              <option value="">{lang === "ms" ? "Semua kekerapan" : "All frequencies"}</option>
              {FREQUENCIES.map((item) => (
                <option key={item} value={item}>
                  {frequencyLabels[item][lang]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="sr-only">
              <T en="Filter by status" ms="Tapis mengikut status" />
            </span>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm outline-none focus:border-border-strong"
            >
              <option value="">{lang === "ms" ? "Semua status" : "All statuses"}</option>
              {STATUSES.map((item) => (
                <option key={item} value={item}>
                  {statusLabels[item][lang]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <p>
            <T en="Showing" ms="Memaparkan" /> {filtered.length}{" "}
            <T en="dataset(s)" ms="set data" />
          </p>
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setQ("");
                setTopic("");
                setFrequency("");
                setStatus("");
              }}
              className="font-medium text-accent hover:underline"
            >
              <T en="Clear filters" ms="Kosongkan tapisan" />
            </button>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-border bg-background p-10 text-center">
          <DatabaseIcon className="mx-auto h-8 w-8 text-muted" />
          <p className="mt-3 text-sm font-medium">
            <T en="No datasets match those filters" ms="Tiada set data sepadan dengan tapisan itu" />
          </p>
          <p className="mt-1 text-xs text-muted">
            <T
              en="TanyaEkonomi does not guess. Clear the filters or try a supported topic."
              ms="TanyaEkonomi tidak meneka. Kosongkan tapisan atau cuba topik yang disokong."
            />
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {filtered.map((dataset) => (
            <article
              key={dataset.id}
              className="flex flex-col rounded-xl border border-border bg-background p-5 transition-colors hover:border-border-strong"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                    <LText text={dataset.topic} />
                  </p>
                  <h2 className="mt-1 text-lg font-semibold leading-snug">
                    <LText text={dataset.title} />
                  </h2>
                </div>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusClass(dataset.status)}`}
                >
                  {statusLabels[dataset.status][lang]}
                </span>
              </div>
              <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted">
                <LText text={dataset.description} />
              </p>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="text-muted">
                    <T en="Frequency" ms="Kekerapan" />
                  </dt>
                  <dd className="mt-0.5 font-medium">{frequencyLabels[dataset.frequency][lang]}</dd>
                </div>
                <div>
                  <dt className="text-muted">
                    <T en="Coverage" ms="Liputan" />
                  </dt>
                  <dd className="mt-0.5 font-medium">
                    {dataset.coverage.label[lang]}
                  </dd>
                </div>
              </dl>
              {dataset.series.length > 0 ? (
                <ul className="mt-4 flex flex-wrap gap-1.5">
                  {dataset.series.slice(0, 4).map((series) => (
                    <li
                      key={series.id}
                      className="rounded-full border border-border bg-surface px-2 py-1 text-[10px] text-muted"
                    >
                      {series.label[lang]}
                    </li>
                  ))}
                  {dataset.series.length > 4 ? (
                    <li className="rounded-full border border-border bg-surface px-2 py-1 text-[10px] text-muted">
                      +{dataset.series.length - 4}
                    </li>
                  ) : null}
                </ul>
              ) : null}
              <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-4">
                <a
                  href={dataset.catalogue_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-muted hover:text-foreground"
                >
                  <T en="Official catalogue" ms="Katalog rasmi" />
                </a>
                <Link
                  href={`/datasets/${dataset.id}`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-surface"
                >
                  <T en="Open dataset" ms="Buka set data" />
                  <ArrowRightIcon className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
