import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { LText, T } from "@/components/bilingual";
import { DataTable } from "@/components/data-table";
import { SeriesChart } from "@/components/charts/series-chart";
import { ArrowRightIcon, DatabaseIcon, DownloadIcon, ExternalLinkIcon } from "@/components/icons";
import { getDatasetDetail } from "@/lib/catalogue";
import { makePlan } from "@/lib/engine/answer";
import { executePlan } from "@/lib/engine/query";
import { formatTimestamp } from "@/lib/format";
import { DATASETS, frequencyText, getDefaultSeries } from "@/lib/registry";
import { UNITS } from "@/lib/units";
import type { QueryExecution } from "@/lib/engine/query";

export function generateStaticParams() {
  return DATASETS.map((dataset) => ({ id: dataset.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const detail = getDatasetDetail(id);
  if (!detail) return { title: "Dataset not found" };
  return {
    title: detail.dataset.title.en,
    description: detail.dataset.description.en,
  };
}

export default async function DatasetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = getDatasetDetail(id);
  if (!detail) notFound();
  const { dataset, coverage, source, manifest } = detail;
  const defaultSeries = getDefaultSeries(dataset);
  let preview: QueryExecution | null = null;
  let previewError: string | null = null;

  if (dataset.queryable && defaultSeries) {
    try {
      preview = executePlan(
        makePlan(
          "trend",
          [{ dataset_id: dataset.id, series_id: defaultSeries.id }],
          null,
          null,
        ),
      );
    } catch (error) {
      previewError =
        error instanceof Error ? error.message : "The preview could not be generated.";
    }
  }

  const askQuestion = defaultSeries
    ? `Show the latest ${defaultSeries.label.en}`
    : `Show ${dataset.title.en}`;
  const statusLabel =
    dataset.status === "validated" && dataset.queryable
      ? { en: "Queryable", ms: "Boleh ditanya" }
      : dataset.status === "discovered"
        ? { en: "Catalogue only", ms: "Katalog sahaja" }
        : { en: dataset.status, ms: dataset.status };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <nav className="mb-4 flex items-center gap-2 text-xs text-muted" aria-label="Breadcrumb">
        <Link href="/datasets" className="hover:text-foreground">
          <T en="Datasets" ms="Set data" />
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate">
          <LText text={dataset.title} />
        </span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
                <LText text={dataset.topic} /> · <LText text={dataset.subtopic} />
              </p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                <LText text={dataset.title} />
              </h1>
            </div>
            <span className="rounded-full border border-border bg-surface px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted">
              <LText text={statusLabel} />
            </span>
          </div>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-muted">
            <LText text={dataset.description} />
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {dataset.queryable && defaultSeries ? (
              <Link
                href={`/?q=${encodeURIComponent(askQuestion)}`}
                className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-2 text-xs font-semibold text-accent-contrast"
              >
                <DatabaseIcon className="h-4 w-4" />
                <T en="Ask about this dataset" ms="Tanya tentang set data ini" />
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-2 text-xs font-medium text-muted">
                <DatabaseIcon className="h-4 w-4" />
                <T en="Not yet queryable" ms="Belum boleh ditanya" />
              </span>
            )}
            <a
              href={dataset.catalogueUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-2 text-xs font-medium text-muted hover:text-foreground"
            >
              <T en="Official BNM page" ms="Halaman rasmi BNM" />
              <ExternalLinkIcon className="h-3.5 w-3.5" />
            </a>
          </div>

          {!dataset.queryable ? (
            <div className="mt-6 rounded-lg border border-warning/40 bg-warning-soft p-4 text-sm leading-6 text-warning">
              <T
                en="This dataset is catalogued but not yet ingested and validated. It is not used in answers. The official links below are provided for transparency."
                ms="Set data ini telah dikatalogkan tetapi belum diingest dan disahkan. Ia tidak digunakan dalam jawapan. Pautan rasmi di bawah disediakan untuk ketelusuran."
              />
            </div>
          ) : null}

          {preview ? (
            <section className="mt-8 space-y-4">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">
                    <T en="Snapshot preview" ms="Pratonton snapshot" />
                  </h2>
                  <p className="text-xs text-muted">
                    <T en="Default series" ms="Siri lalai" />:{" "}
                    {defaultSeries ? <LText text={defaultSeries.label} /> : null}
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-border bg-background p-3 sm:p-4">
                <SeriesChart spec={preview.chart} />
              </div>
              <details className="rounded-xl border border-border bg-background p-3 sm:p-4">
                <summary className="cursor-pointer text-sm font-medium">
                  <T en="Accessible data preview" ms="Pratonton data boleh akses" />
                </summary>
                <div className="mt-3">
                  <DataTable spec={preview.table} />
                </div>
              </details>
            </section>
          ) : previewError ? (
            <p className="mt-8 rounded-lg border border-danger/40 bg-danger-soft p-4 text-sm text-danger">
              {previewError}
            </p>
          ) : null}

          {dataset.series.length > 0 ? (
            <section className="mt-8">
              <h2 className="text-lg font-semibold">
                <T en="Registered series" ms="Siri berdaftar" />
              </h2>
              <p className="mt-1 text-xs text-muted">
                <T
                  en="Only these series are used by the query engine. Units and transformations are registered, not guessed."
                  ms="Hanya siri ini digunakan oleh enjin pertanyaan. Unit dan transformasi didaftarkan, bukan diteka."
                />
              </p>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {dataset.series.map((series) => (
                  <li
                    key={series.id}
                    className="rounded-lg border border-border bg-surface p-3"
                  >
                    <p className="text-sm font-medium">
                      <LText text={series.label} />
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {series.unitLabel ? (
                        <LText text={series.unitLabel} />
                      ) : (
                        <LText text={UNITS[series.unit].label} />
                      )}
                      {series.default ? (
                        <>
                          {" · "}
                          <T en="default" ms="lalai" />
                        </>
                      ) : null}
                    </p>
                    <Link
                      href={`/?q=${encodeURIComponent(`Show the latest ${series.label.en}`)}`}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                    >
                      <T en="Ask" ms="Tanya" />
                      <ArrowRightIcon className="h-3 w-3" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {dataset.variables.length > 0 ? (
            <section className="mt-8">
              <h2 className="text-lg font-semibold">
                <T en="Variables" ms="Pemboleh ubah" />
              </h2>
              <div className="mt-3 overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="bg-surface-strong">
                    <tr>
                      <th scope="col" className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
                        <T en="Variable" ms="Pemboleh ubah" />
                      </th>
                      <th scope="col" className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
                        <T en="Values" ms="Nilai" />
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {dataset.variables.map((variable) => (
                      <tr key={variable.name} className="border-t border-border">
                        <td className="px-3 py-3 align-top">
                          <p className="font-medium">
                            <LText text={variable.label} />
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted">
                            {variable.name}
                          </p>
                        </td>
                        <td className="px-3 py-3 align-top text-xs text-muted">
                          {variable.values.length === 0 ? (
                            "—"
                          ) : (
                            <ul className="flex flex-wrap gap-1.5">
                              {variable.values.map((value) => (
                                <li
                                  key={value.value}
                                  className="rounded border border-border bg-surface px-1.5 py-0.5"
                                  title={value.value}
                                >
                                  <LText text={value.label} />
                                </li>
                              ))}
                            </ul>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          <section className="mt-8">
            <h2 className="text-lg font-semibold">
              <T en="Methodology and notes" ms="Metodologi dan nota" />
            </h2>
            <div className="mt-2 space-y-3 text-sm leading-6 text-muted">
              <p>
                <LText text={dataset.methodology} />
              </p>
              {dataset.notes.map((note) => (
                <p key={note.en} className="rounded-lg border border-border bg-surface p-3">
                  <LText text={note} />
                </p>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="rounded-xl border border-border bg-surface p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
              <T en="Details" ms="Butiran" />
            </h2>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">
                  <T en="Status" ms="Status" />
                </dt>
                <dd className="font-medium">
                  <LText text={statusLabel} />
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">
                  <T en="Frequency" ms="Kekerapan" />
                </dt>
                <dd className="font-medium">
                  <LText text={frequencyText(dataset.frequency)} />
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">
                  <T en="Coverage" ms="Liputan" />
                </dt>
                <dd className="text-right font-medium">
                  {coverage ? <LText text={coverage.label} /> : "—"}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">
                  <T en="Data as of" ms="Data setakat" />
                </dt>
                <dd className="text-right font-medium">
                  {manifest?.metadata.data_as_of ? (
                    <T
                      en={formatTimestamp(manifest.metadata.data_as_of, "en")}
                      ms={formatTimestamp(manifest.metadata.data_as_of, "ms")}
                    />
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">
                  <T en="Last updated" ms="Kemas kini terakhir" />
                </dt>
                <dd className="text-right font-medium">
                  {manifest?.metadata.last_updated ? (
                    <T
                      en={formatTimestamp(manifest.metadata.last_updated, "en")}
                      ms={formatTimestamp(manifest.metadata.last_updated, "ms")}
                    />
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
              {manifest ? (
                <>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted">
                      <T en="Rows" ms="Baris" />
                    </dt>
                    <dd className="font-medium tabular">{manifest.rows}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted">
                      <T en="Snapshot" ms="Snapshot" />
                    </dt>
                    <dd className="font-mono text-[10px]">{detail.snapshot_id}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-muted">
                      <T en="Checksum" ms="Jumlah semak" />
                    </dt>
                    <dd className="font-mono text-[10px]">{manifest.sha256.slice(0, 16)}…</dd>
                  </div>
                </>
              ) : null}
            </dl>
          </section>

          <section className="rounded-xl border border-border bg-surface p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
              <T en="Download" ms="Muat turun" />
            </h2>
            <p className="mt-2 text-xs leading-5 text-muted">
              <T
                en="Official BNM files are linked directly. The TanyaEkonomi snapshot is a small validated copy used by the query engine."
                ms="Fail rasmi BNM dipautkan secara terus. Snapshot TanyaEkonomi ialah salinan kecil yang disahkan dan digunakan oleh enjin pertanyaan."
              />
            </p>
            <ul className="mt-3 space-y-2 text-xs">
              {[
                { label: "CSV", href: dataset.csvUrl, official: true },
                { label: "Parquet", href: dataset.parquetUrl, official: true },
              ].map((item) => (
                <li key={item.label}>
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-accent hover:underline"
                  >
                    <DownloadIcon className="h-3.5 w-3.5" />
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-3 border-t border-border pt-3 text-[11px] leading-5 text-muted">
              <T en="Source" ms="Sumber" />: Bank Negara Malaysia
              <br />
              <a
                href={dataset.termsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-foreground"
              >
                <T en="Terms of Use for BNM Datasets" ms="Terma Penggunaan Set Data BNM" />
              </a>
            </p>
          </section>

          {source ? (
            <section className="rounded-xl border border-border bg-surface p-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
                <T en="Citation" ms="Petikan" />
              </h2>
              <p className="mt-2 text-xs leading-5 text-muted">
                <LText text={source.citation} />
              </p>
            </section>
          ) : null}

          <section className="rounded-xl border border-border bg-surface p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
              <T en="Independent project" ms="Projek bebas" />
            </h2>
            <p className="mt-2 text-xs leading-5 text-muted">
              <T
                en="TanyaEkonomi is independent and is not affiliated with or endorsed by Bank Negara Malaysia. Data remains subject to BNM's terms. This is not financial advice."
                ms="TanyaEkonomi adalah bebas dan tidak bergabung atau disokong oleh Bank Negara Malaysia. Data kekal tertakluk kepada terma BNM. Ini bukan nasihat kewangan."
              />
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
