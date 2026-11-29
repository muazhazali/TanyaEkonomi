"use client";

import { useMemo } from "react";

import { useLang } from "@/components/theme-language";
import { formatObservationDate, formatValue } from "@/lib/format";
import type { ChartPoint, ChartSpec } from "@/lib/types";
import { UNITS } from "@/lib/units";

const WIDTH = 760;
const HEIGHT = 320;
const MARGIN = { top: 28, right: 36, bottom: 44, left: 68 };

const COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
];

function niceStep(range: number, count: number): number {
  if (!Number.isFinite(range) || range <= 0) return 1;
  const rough = range / Math.max(1, count);
  const power = 10 ** Math.floor(Math.log10(rough));
  const normalized = rough / power;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10;
  return step * power;
}

function dateValue(iso: string): number {
  return Date.parse(`${iso}T00:00:00Z`);
}

function pathFor(points: Array<{ x: number; y: number }>, step: boolean): string {
  if (points.length === 0) return "";
  if (!step) {
    return points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
  }
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let index = 1; index < points.length; index += 1) {
    path += ` H ${points[index].x} V ${points[index].y}`;
  }
  return path;
}

export function SeriesChart({ spec }: { spec: ChartSpec }) {
  const lang = useLang();
  const unit = UNITS[spec.unit];
  const geometry = useMemo(() => {
    const allPoints = spec.series.flatMap((series) => series.points);
    if (allPoints.length === 0) return null;
    const isBar = spec.type === "bar";
    const plotLeft = MARGIN.left;
    const plotTop = MARGIN.top;
    const plotWidth = WIDTH - MARGIN.left - MARGIN.right;
    const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;

    const values = allPoints.map((point) => point.y);
    let minValue = Math.min(...values);
    let maxValue = Math.max(...values);
    if (isBar) {
      minValue = Math.min(0, minValue);
      maxValue = Math.max(0, maxValue);
    }
    if (minValue === maxValue) {
      const pad = Math.abs(minValue) * 0.1 || 1;
      minValue -= pad;
      maxValue += pad;
    }
    const step = niceStep(maxValue - minValue, 5);
    const yMin = Math.floor(minValue / step) * step;
    const yMax = Math.ceil(maxValue / step) * step;
    const yTicks: number[] = [];
    for (let value = yMin; value <= yMax + step * 0.5; value += step) {
      yTicks.push(Number(value.toFixed(10)));
    }

    const y = (value: number) =>
      plotTop + plotHeight - ((value - yMin) / (yMax - yMin || 1)) * plotHeight;

    let x: (point: ChartPoint, index: number) => number;
    const xTicks: Array<{ x: number; label: string }> = [];
    if (isBar) {
      const count = Math.max(...spec.series.map((series) => series.points.length));
      const band = plotWidth / Math.max(1, count);
      x = (_point, index) => plotLeft + band * (index + 0.5);
      const every = Math.max(1, Math.ceil(count / 6));
      const first = spec.series[0]?.points ?? [];
      first.forEach((point, index) => {
        if (index % every !== 0 && index !== first.length - 1) return;
        xTicks.push({
          x: plotLeft + band * (index + 0.5),
          label: formatObservationDate(point.x, spec.frequency, lang),
        });
      });
      return {
        isBar,
        plotLeft,
        plotTop,
        plotWidth,
        plotHeight,
        band,
        y,
        x,
        yTicks,
        xTicks,
        yMin,
        yMax,
      };
    }

    const times = allPoints.map((point) => dateValue(point.x));
    const timeMin = Math.min(...times);
    const timeMax = Math.max(...times);
    const span = timeMax - timeMin || 1;
    x = (point) => plotLeft + ((dateValue(point.x) - timeMin) / span) * plotWidth;
    for (let index = 0; index <= 4; index += 1) {
      const time = timeMin + (span * index) / 4;
      const iso = new Date(time).toISOString().slice(0, 10);
      xTicks.push({
        x: plotLeft + (plotWidth * index) / 4,
        label: formatObservationDate(iso, spec.frequency, lang),
      });
    }
    return {
      isBar,
      plotLeft,
      plotTop,
      plotWidth,
      plotHeight,
      band: 0,
      y,
      x,
      yTicks,
      xTicks,
      yMin,
      yMax,
    };
  }, [spec, lang]);

  if (!geometry) {
    return (
      <p className="rounded-lg border border-border bg-surface p-4 text-sm text-muted">
        No chartable observations.
      </p>
    );
  }

  const title = spec.title[lang];
  const description = `${title}. ${spec.series
    .map((series) => series.label[lang])
    .join(", ")}. Unit: ${spec.unit_label[lang]}.`;

  return (
    <figure className="min-w-0">
      <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
        <div>
          <figcaption className="text-sm font-semibold">{title}</figcaption>
          <p className="text-xs text-muted">
            {spec.x_label[lang]} · {spec.unit_label[lang]}
          </p>
        </div>
        {spec.series.length > 1 ? (
          <ul className="flex flex-wrap items-center gap-3 text-xs text-muted">
            {spec.series.map((series, index) => (
              <li key={series.id} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ background: COLORS[index % COLORS.length] }}
                  aria-hidden="true"
                />
                {series.label[lang]}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="h-auto w-full min-w-[560px]"
          role="img"
          aria-label={description}
        >
          <title>{title}</title>
          <desc>{description}</desc>

          {geometry.yTicks.map((tick) => (
            <g key={`y-${tick}`}>
              <line
                x1={geometry.plotLeft}
                x2={geometry.plotLeft + geometry.plotWidth}
                y1={geometry.y(tick)}
                y2={geometry.y(tick)}
                className="chart-grid"
              />
              <text
                x={geometry.plotLeft - 10}
                y={geometry.y(tick) + 4}
                textAnchor="end"
                className="chart-label"
              >
                {formatValue(tick, unit, lang, undefined, spec.precision)}
              </text>
            </g>
          ))}

          {geometry.xTicks.map((tick, index) => (
            <text
              key={`x-${index}`}
              x={tick.x}
              y={HEIGHT - MARGIN.bottom + 20}
              textAnchor={
                index === 0
                  ? "start"
                  : index === geometry.xTicks.length - 1
                    ? "end"
                    : "middle"
              }
              className="chart-label"
            >
              {tick.label}
            </text>
          ))}

          <line
            x1={geometry.plotLeft}
            x2={geometry.plotLeft + geometry.plotWidth}
            y1={geometry.plotTop + geometry.plotHeight}
            y2={geometry.plotTop + geometry.plotHeight}
            className="chart-axis"
          />
          <line
            x1={geometry.plotLeft}
            x2={geometry.plotLeft}
            y1={geometry.plotTop}
            y2={geometry.plotTop + geometry.plotHeight}
            className="chart-axis"
          />

          {spec.series.map((series, seriesIndex) => {
            const color = COLORS[seriesIndex % COLORS.length];
            if (geometry.isBar) {
              const barWidth = Math.max(2, geometry.band * 0.66);
              return (
                <g key={series.id}>
                  {series.points.map((point, index) => {
                    const x = geometry.x(point, index);
                    const zero = geometry.y(0);
                    const y = geometry.y(point.y);
                    return (
                      <rect
                        key={`${series.id}-${point.x}-${index}`}
                        x={x - barWidth / 2}
                        y={Math.min(y, zero)}
                        width={barWidth}
                        height={Math.max(1, Math.abs(zero - y))}
                        fill={color}
                        className="chart-bar"
                      >
                        <title>
                          {formatObservationDate(point.x, spec.frequency, lang)}:{" "}
                          {formatValue(point.y, unit, lang, undefined, spec.precision)}
                        </title>
                      </rect>
                    );
                  })}
                </g>
              );
            }
            const points = series.points.map((point, index) => ({
              x: geometry.x(point, index),
              y: geometry.y(point.y),
            }));
            return (
              <g key={series.id}>
                <path
                  d={pathFor(points, spec.type === "step" || series.chart === "step")}
                  className="chart-line"
                  stroke={color}
                />
                {points.length <= 40
                  ? points.map((point, index) => (
                      <circle
                        key={`${series.id}-point-${index}`}
                        cx={point.x}
                        cy={point.y}
                        r={3}
                        fill={color}
                        className="chart-point"
                      >
                        <title>
                          {formatObservationDate(series.points[index].x, spec.frequency, lang)}:{" "}
                          {formatValue(
                            series.points[index].y,
                            unit,
                            lang,
                            undefined,
                            spec.precision,
                          )}
                        </title>
                      </circle>
                    ))
                  : null}
              </g>
            );
          })}

          <text
            x={geometry.plotLeft}
            y={MARGIN.top - 10}
            className="chart-label"
            textAnchor="start"
          >
            {spec.unit_label[lang]}
          </text>
        </svg>
      </div>
      {spec.notes.length > 0 ? (
        <ul className="mt-2 space-y-1 text-xs text-muted">
          {spec.notes.map((note) => (
            <li key={note.en}>{note[lang]}</li>
          ))}
        </ul>
      ) : null}
    </figure>
  );
}
