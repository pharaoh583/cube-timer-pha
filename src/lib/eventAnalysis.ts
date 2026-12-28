import type { Solve } from "./stats.ts";

export const analysisLayouts = {
  "333-cfop": { event: "333", phases: ["Cross", "F2L", "OLL", "PLL"] },
  "skewb-layers": { event: "skewb", phases: ["First layer", "Last layer"] },
} as const;

export type AnalysisLayout = keyof typeof analysisLayouts;

export function quantile(values: number[], fraction: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * fraction;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

function ranks(values: number[]): number[] {
  const sorted = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value);
  const result = Array<number>(values.length);
  for (let start = 0; start < sorted.length;) {
    let end = start + 1;
    while (end < sorted.length && sorted[end].value === sorted[start].value) end++;
    const rank = (start + 1 + end) / 2;
    for (let i = start; i < end; i++) result[sorted[i].index] = rank;
    start = end;
  }
  return result;
}

export function spearman(pairs: [number, number][]): number | null {
  if (pairs.length < 2) return null;
  const x = ranks(pairs.map((pair) => pair[0]));
  const y = ranks(pairs.map((pair) => pair[1]));
  const mean = (pairs.length + 1) / 2;
  let covariance = 0;
  let xVariance = 0;
  let yVariance = 0;
  for (let i = 0; i < pairs.length; i++) {
    const dx = x[i] - mean;
    const dy = y[i] - mean;
    covariance += dx * dy;
    xVariance += dx * dx;
    yVariance += dy * dy;
  }
  return xVariance && yVariance ? covariance / Math.sqrt(xVariance * yVariance) : null;
}

export function validInspection(solve: Solve): number | null {
  return typeof solve.inspectionTime === "number" && Number.isFinite(solve.inspectionTime) && solve.inspectionTime >= 0
    ? solve.inspectionTime : null;
}

export function eventAnalysis(solves: Solve[], layout: AnalysisLayout) {
  const definition = analysisLayouts[layout];
  const matching = solves.filter((solve) => solve.event === definition.event && solve.analysisLayout === layout &&
    solve.phases.length === definition.phases.length && Number.isFinite(solve.time) && solve.time >= 0 &&
    solve.phases.every((phase) => Number.isFinite(phase) && phase >= 0));
  const phaseSummary = definition.phases.map((name, index) => {
    const values = matching.map((solve) => solve.phases[index]);
    const q1 = quantile(values, 0.25);
    const q3 = quantile(values, 0.75);
    const shares = matching.filter((solve) => solve.time > 0).map((solve) => solve.phases[index] / solve.time * 100);
    const upperFence = q1 === null || q3 === null ? null : q3 + 1.5 * (q3 - q1);
    return { name, median: quantile(values, 0.5), iqr: q1 === null || q3 === null ? null : q3 - q1, share: quantile(shares, 0.5), shareCount: shares.length, highOutliers: upperFence === null ? 0 : values.filter((value) => value > upperFence).length };
  });
  const series = [
    { name: "Inspection", values: matching.map(validInspection) },
    ...definition.phases.map((name, index) => ({ name, values: matching.map((solve) => solve.phases[index]) })),
    { name: "Total", values: matching.map((solve) => solve.time) },
  ];
  const correlations = series.flatMap((first, i) => series.slice(i + 1).map((second, offset) => {
    const pairs: [number, number][] = [];
    first.values.forEach((value, index) => {
      const other = second.values[index];
      if (value !== null && other !== null) pairs.push([value, other]);
    });
    return { first: first.name, second: second.name, firstIndex: i, secondIndex: i + offset + 1, count: pairs.length, value: spearman(pairs) };
  }));
  const fields = [series[0], ...series.slice(1, -1)];
  const fences = fields.map((field) => {
    const values = field.values.filter((value): value is number => value !== null);
    const q1 = quantile(values, 0.25);
    const q3 = quantile(values, 0.75);
    return q1 === null || q3 === null ? null : [q1 - 1.5 * (q3 - q1), q3 + 1.5 * (q3 - q1)];
  });
  const flags = matching.map((solve, index) => {
    const reasons = layout === "333-cfop"
      ? fields.flatMap((field, fieldIndex) => {
        const value = field.values[index];
        const fence = fences[fieldIndex];
        return value !== null && fence && (value < fence[0] || value > fence[1]) ? [`${field.name} outlier`] : [];
      })
      : [
        ...(Math.abs(solve.time - solve.phases.reduce((sum, phase) => sum + phase, 0)) > 250 ? ["Split drift > 0.25 s"] : []),
        ...(solve.phases.some((phase) => phase < 150) ? ["Phase < 0.15 s"] : []),
      ];
    return { solve, reasons };
  }).filter((item) => item.reasons.length > 0);
  const inspected = matching.flatMap((solve) => {
    const inspection = validInspection(solve);
    return inspection === null ? [] : [{ solve, inspection }];
  });
  const ordered = [...matching].sort((a, b) => a.date - b.date);
  const half = Math.floor(ordered.length / 2);
  return {
    matching, phaseSummary, correlations, flags, inspected,
    earlyF2L: half ? quantile(ordered.slice(0, half).map((solve) => solve.phases[1]), 0.5) : null,
    lateF2L: half ? quantile(ordered.slice(ordered.length - half).map((solve) => solve.phases[1]), 0.5) : null,
    halfCount: half,
  };
}
