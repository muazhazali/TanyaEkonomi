"use client";

import { LText, T } from "./bilingual";
import { ExportButton } from "./export-button";
import { useLang } from "./theme-language";
import type { LocalizedText, TableSpec } from "@/lib/types";

function cellValue(value: LocalizedText | string | number | null) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "object") return <LText text={value} />;
  return value;
}

export function DataTable({ spec }: { spec: TableSpec }) {
  const lang = useLang();
  const regionLabel =
    lang === "ms" ? "Jadual data yang boleh ditatal" : "Scrollable data table";

  return (
    <div className="min-w-0">
      <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-xl text-xs leading-5 text-muted">
          <LText text={spec.caption} />
        </p>
        <ExportButton plan={spec.export_plan} />
      </div>
      <div
        className="max-h-80 overflow-auto rounded-lg border border-border"
        tabIndex={0}
        role="region"
        aria-label={regionLabel}
      >
        <table className="w-full min-w-[520px] border-collapse text-left text-sm">
          <caption className="sr-only">
            <LText text={spec.caption} />
          </caption>
          <thead className="sticky top-0 bg-surface-strong">
            <tr>
              {spec.columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={`border-b border-border px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted ${
                    column.numeric ? "text-right" : ""
                  }`}
                >
                  <LText text={column.label} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {spec.rows.map((row, index) => (
              <tr key={index} className="border-b border-border last:border-0">
                {spec.columns.map((column) => (
                  <td
                    key={column.key}
                    className={`px-3 py-2 align-top ${
                      column.numeric ? "text-right tabular" : ""
                    }`}
                  >
                    {cellValue(row[column.key])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-muted">
        <T
          en={`Showing ${spec.shown_rows} of ${spec.total_rows} observation(s). The CSV uses the full validated query.`}
          ms={`Memaparkan ${spec.shown_rows} daripada ${spec.total_rows} pemerhatian. CSV menggunakan pertanyaan disahkan penuh.`}
        />
      </p>
    </div>
  );
}
