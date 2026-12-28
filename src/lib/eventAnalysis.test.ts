import { strict as assert } from "node:assert";
import { test } from "node:test";
import { eventAnalysis, quantile, spearman } from "./eventAnalysis.ts";
import type { Solve } from "./stats.ts";

const solve = (overrides: Partial<Solve>): Solve => ({
  id: "solve", event: "333", time: 10000, phases: [1000, 5000, 2000, 2000], scramble: "R U", date: 1,
  ...overrides,
});

test("quantiles interpolate and Spearman uses average ranks for ties", () => {
  assert.equal(quantile([], 0.5), null);
  assert.equal(quantile([4, 1, 3, 2], 0.25), 1.75);
  assert.equal(spearman([[1, 3], [2, 2], [3, 1]]), -1);
  assert.ok(Math.abs(spearman([[1, 1], [1, 2], [2, 3]])! - Math.sqrt(3) / 2) < 1e-10);
  assert.equal(spearman([[1, 2], [1, 3]]), null);
  assert.equal(spearman([[1, 2]]), null);
});

test("3x3 analysis excludes unlabelled, wrong-layout and wrong-count solves", () => {
  const data = [
    solve({ id: "a", analysisLayout: "333-cfop", inspectionTime: 3000, phases: [1000, 5000, 2000, 2000], date: 1 }),
    solve({ id: "b", analysisLayout: "333-cfop", inspectionTime: 5000, phases: [2000, 4000, 2000, 2000], date: 2 }),
    solve({ id: "c", analysisLayout: "333-cfop", inspectionTime: null, phases: [3000, 3000, 2000, 2000], date: 3 }),
    solve({ id: "legacy" }),
    solve({ id: "bad-count", analysisLayout: "333-cfop", phases: [10000] }),
    solve({ id: "wrong-event", event: "skewb", analysisLayout: "333-cfop" }),
  ];
  const result = eventAnalysis(data, "333-cfop");
  assert.equal(result.matching.length, 3);
  assert.equal(result.inspected.length, 2);
  assert.equal(result.phaseSummary[0].median, 2000);
  assert.equal(result.phaseSummary[0].iqr, 1000);
  assert.equal(result.phaseSummary[0].share, 20);
  const cross = result.correlations.find((item) => item.first === "Inspection" && item.second === "Cross")!;
  assert.equal(cross.count, 2);
  assert.equal(cross.value, 1);
  assert.equal(result.earlyF2L, 5000);
  assert.equal(result.lateF2L, 3000);
  assert.equal(result.halfCount, 1);
});

test("3x3 IQR flags expose affected solves and omit missing inspection", () => {
  const data = [1, 1, 1, 1, 10].map((value, index) => solve({
    id: String(index), analysisLayout: "333-cfop", inspectionTime: index === 0 ? null : value * 1000,
    phases: [value * 1000, 5000, 2000, 2000],
  }));
  const result = eventAnalysis(data, "333-cfop");
  assert.deepEqual(result.flags.map(({ solve, reasons }) => [solve.id, reasons]), [["4", ["Inspection outlier", "Cross outlier"]]]);
  assert.equal(result.phaseSummary[0].highOutliers, 1);
});

test("Skewb flags short phases and drift at strict thresholds", () => {
  const base: Partial<Solve> = { event: "skewb", analysisLayout: "skewb-layers" };
  const data = [
    solve({ ...base, id: "normal", time: 2000, phases: [150, 1850] }),
    solve({ ...base, id: "short", time: 2000, phases: [149, 1851] }),
    solve({ ...base, id: "drift", time: 2000, phases: [500, 1249] }),
    solve({ ...base, id: "boundary", time: 2000, phases: [500, 1250] }),
    solve({ ...base, id: "zero", time: 0, phases: [0, 0] }),
  ];
  const result = eventAnalysis(data, "skewb-layers");
  assert.deepEqual(result.flags.map(({ solve }) => solve.id), ["short", "drift", "zero"]);
  assert.equal(result.phaseSummary[0].shareCount, 4);
  assert.equal(result.correlations.length, 6);
});
