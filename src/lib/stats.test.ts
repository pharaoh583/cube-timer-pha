import { strict as assert } from "node:assert";
import { test } from "node:test";
import { average, deviation, formatTime, inspectionAnalysis, rollingAverage, solveStatistics, type Solve } from "./stats.ts";

test("solve statistics handle empty data and calculate all metrics from the same time series", () => {
  assert.deepEqual(solveStatistics([]).map((stat) => stat.value), [null, null, null, null, null, null]);
  assert.deepEqual(solveStatistics([5000, 1000, 2000, 3000, 4000]).map((stat) => stat.value),
    [1000, 3000, null, null, 3000, Math.sqrt(2000000)]);
});

test("rolling averages use the most recent window and trim both extremes", () => {
  assert.equal(rollingAverage([1, 2, 3, 4, 100, 999], 5), 3);
  assert.equal(rollingAverage([1, 2], 5), null);
  assert.equal(rollingAverage(Array.from({ length: 100 }, (_, i) => i + 1), 100), 50.5);
});

test("ao12 and ao100 trim the required number of solves from each end", () => {
  assert.equal(rollingAverage([0, ...Array.from({ length: 10 }, (_, i) => i + 3), 1000], 12), 7.5);
  const times = [...Array(5).fill(0), ...Array(90).fill(50), ...Array(5).fill(500)];
  assert.equal(rollingAverage(times, 100), 50);
  assert.equal(rollingAverage(times.slice(0, 99), 100), null);
});

test("mean and population deviation handle empty and populated data", () => {
  assert.equal(average([]), null);
  assert.equal(deviation([]), null);
  assert.equal(average([1000, 2000, 3000]), 2000);
  assert.ok(Math.abs(deviation([1000, 2000, 3000])! - Math.sqrt(2000000 / 3)) < 0.0001);
});

test("format times at minute boundaries without rounding up", () => {
  assert.equal(formatTime(59999), "59.99");
  assert.equal(formatTime(60000), "1:00.00");
  assert.equal(formatTime(123456), "2:03.45");
});

test("inspection analysis uses per-solve limits, exact boundaries, and matching phases", () => {
  const solve = (inspectionTime: number, inspectionLimit: number, time: number, phases: number[]): Solve =>
    ({ id: String(time), event: "333", time, inspectionTime, inspectionLimit, phases, scramble: "", date: 0 });
  const solves = [
    solve(0, 15000, 10000, [4000, 6000]),
    solve(5000, 15000, 12000, [5000, 7000]),
    solve(10000, 15000, 14000, [6000, 8000]),
    solve(15000, 15000, 16000, [16000]),
    solve(15001, 15000, 18000, [8000, 10000]),
    solve(3000, 6000, 20000, [9000, 11000]),
    { ...solve(6000, 15000, 22000, [10000, 12000]), inspectionLimit: undefined },
    { ...solve(1000, 15000, 24000, [11000, 13000]), inspectionTime: null },
    { ...solve(1000, 15000, 26000, [12000, 14000]), inspectionTime: -1 },
  ];
  const result = inspectionAnalysis(solves, 2);
  assert.equal(result.inspectedCount, 7);
  assert.equal(result.missingLimitCount, 1);
  assert.equal(result.overtimeCount, 1);
  assert.equal(result.overtimeTotal, 6);
  assert.deepEqual(result.groups.map(({ count, solveMean, firstPhaseCount, firstPhaseMean }) =>
    [count, solveMean, firstPhaseCount, firstPhaseMean]), [
    [1, 10000, 1, 4000],
    [2, 16000, 2, 7000],
    [3, 16000, 2, 7000],
  ]);
  assert.equal(result.phaseCount, 6);
  assert.equal(result.phases[0].mean, 7000);
  assert.equal(result.phases[1].mean, 9000);
});

test("inspection analysis handles missing data and invalid limits without inventing overtime", () => {
  const base: Solve = { id: "1", event: "333", time: 10000, phases: [10000], scramble: "", date: 0 };
  const empty = inspectionAnalysis([base, { ...base, inspectionTime: null }], 1);
  assert.equal(empty.mean, null);
  assert.equal(empty.deviation, null);
  assert.equal(empty.overtimeTotal, 0);
  assert.deepEqual(empty.groups.map((group) => group.solveMean), [null, null, null]);
  const missing = inspectionAnalysis([{ ...base, inspectionTime: 5000, inspectionLimit: 0 }], 2);
  assert.equal(missing.mean, 5000);
  assert.equal(missing.missingLimitCount, 1);
  assert.equal(missing.overtimeTotal, 0);
  assert.equal(missing.phaseCount, 0);
  assert.equal(missing.phases[0].mean, null);
});
