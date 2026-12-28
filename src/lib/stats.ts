import type { SolveTags } from "./solveTags.ts";

export type Solve = {
  id: string;
  event: "333" | "444" | "skewb";
  time: number;
  inspectionTime?: number | null;
  inspectionLimit?: number | null;
  analysisLayout?: "333-cfop" | "skewb-layers";
  tags?: SolveTags;
  phases: number[];
  scramble: string;
  date: number;
};

export function average(values: number[]): number | null {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

export function deviation(values: number[]): number | null {
  const mean = average(values);
  return mean === null ? null : Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length);
}

export function inspectionAnalysis(solves: Solve[], phaseCount: number) {
  const inspected = solves.filter((solve): solve is Solve & { inspectionTime: number } =>
    typeof solve.inspectionTime === "number" && Number.isFinite(solve.inspectionTime) && solve.inspectionTime >= 0);
  const withLimit = inspected.filter((solve): solve is Solve & { inspectionTime: number; inspectionLimit: number } =>
    typeof solve.inspectionLimit === "number" && Number.isFinite(solve.inspectionLimit) && solve.inspectionLimit > 0);
  const inspectionTimes = inspected.map((solve) => solve.inspectionTime);
  const groups = [
    { label: "Short", range: "Under ⅓", solves: [] as Solve[] },
    { label: "Medium", range: "⅓ to under ⅔", solves: [] as Solve[] },
    { label: "Long", range: "⅔ or more", solves: [] as Solve[] },
  ];
  for (const solve of withLimit) {
    const ratio = solve.inspectionTime / solve.inspectionLimit;
    groups[ratio < 1 / 3 ? 0 : ratio < 2 / 3 ? 1 : 2].solves.push(solve);
  }
  const matchingPhases = inspected.filter((solve) => solve.phases.length === phaseCount);
  return {
    inspectedCount: inspected.length,
    missingLimitCount: inspected.length - withLimit.length,
    mean: average(inspectionTimes),
    deviation: deviation(inspectionTimes),
    overtimeCount: withLimit.filter((solve) => solve.inspectionTime > solve.inspectionLimit).length,
    overtimeTotal: withLimit.length,
    groups: groups.map((group) => {
      const matching = group.solves.filter((solve) => solve.phases.length === phaseCount);
      return {
        label: group.label,
        range: group.range,
        count: group.solves.length,
        solveMean: average(group.solves.map((solve) => solve.time)),
        firstPhaseCount: matching.length,
        firstPhaseMean: average(matching.map((solve) => solve.phases[0])),
      };
    }),
    phaseCount: matchingPhases.length,
    phases: Array.from({ length: phaseCount }, (_, index) => {
      const values = matchingPhases.map((solve) => solve.phases[index]);
      return { mean: average(values), deviation: deviation(values) };
    }),
  };
}

export function rollingAverage(values: number[], count: number): number | null {
  if (values.length < count) return null;
  const sorted = values.slice(0, count).sort((a, b) => a - b);
  const trim = Math.ceil(count * 0.05);
  return average(sorted.slice(trim, -trim));
}

export function solveStatistics(values: number[]): { label: string; value: number | null }[] {
  return [
    { label: "Best time", value: values.length ? values.reduce((best, value) => Math.min(best, value), Infinity) : null },
    { label: "Average of 5", value: rollingAverage(values, 5) },
    { label: "Average of 12", value: rollingAverage(values, 12) },
    { label: "Average of 100", value: rollingAverage(values, 100) },
    { label: "Mean", value: average(values) },
    { label: "Std. deviation", value: deviation(values) },
  ];
}

export function formatTime(milliseconds: number): string {
  const centiseconds = Math.floor(milliseconds / 10);
  const minutes = Math.floor(centiseconds / 6000);
  const seconds = Math.floor(centiseconds / 100) % 60;
  const fraction = String(centiseconds % 100).padStart(2, "0");
  return minutes ? `${minutes}:${String(seconds).padStart(2, "0")}.${fraction}` : `${seconds}.${fraction}`;
}
