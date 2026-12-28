export type Solve = {
  id: string;
  event: "333" | "444" | "skewb";
  time: number;
  inspectionTime?: number | null;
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
