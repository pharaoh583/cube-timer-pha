import { strict as assert } from "node:assert";
import { test } from "node:test";
import { average, deviation, formatTime, rollingAverage, solveStatistics } from "./stats.ts";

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
