import { strict as assert } from "node:assert";
import { test } from "node:test";
import { correlationsByCase, tagBreakdown } from "./tagAnalysis.ts";
import { filterTaggedSolves, invalidTag, tagValue, untagged } from "./solveTags.ts";
import type { Solve } from "./stats.ts";

const solve = (overrides: Partial<Solve>): Solve => ({
  id: "s", event: "skewb", analysisLayout: "skewb-layers",
  time: 10000, phases: [4000, 6000], scramble: "R U", date: 1, ...overrides,
});

test("legacy tags default to none while optional tags remain untagged", () => {
  const legacy = solve({});
  assert.equal(tagValue(legacy, "ll_fault"), "none");
  assert.equal(tagValue(legacy, "case_class"), untagged);
  assert.equal(tagValue(solve({ tags: { case_class: "pits" } }), "case_class"), "pits");
  assert.equal(tagValue(solve({ tags: JSON.parse('{"case_class":"broken"}') }), "case_class"), invalidTag);
});

test("filters combine tag selections and ignore legacy split quality tags", () => {
  const data = [
    solve({ id: "legacy" }),
    solve({ id: "ok", tags: JSON.parse('{"ll_fault":"rec_pause","split_flag":"ok","case_class":"pix"}') }),
    solve({ id: "bounce", tags: JSON.parse('{"ll_fault":"rec_pause","split_flag":"bounce","case_class":"pix"}') }),
    solve({ id: "invalid", tags: JSON.parse('{"split_flag":"broken"}') }),
  ];
  assert.deepEqual(filterTaggedSolves(data, {}).map((item) => item.id), ["legacy", "ok", "bounce", "invalid"]);
  assert.deepEqual(filterTaggedSolves(data, { ll_fault: "rec_pause", case_class: "pix" }).map((item) => item.id), ["ok", "bounce"]);
  assert.deepEqual(filterTaggedSolves(data, { case_class: untagged }).map((item) => item.id), ["legacy", "invalid"]);
});

test("tag breakdown uses cohort quartile, includes ties, and compares against none", () => {
  const data = [
    solve({ id: "a", phases: [1000, 1000] }),
    solve({ id: "b", phases: [2000, 2000], tags: { ll_fault: "none" } }),
    solve({ id: "c", phases: [3000, 3000], tags: { ll_fault: "rec_pause" } }),
    solve({ id: "d", phases: [4000, 3000], tags: { ll_fault: "rec_pause" } }),
  ];
  const result = tagBreakdown(data, "ll_fault");
  assert.deepEqual(result.map((group) => [group.value, group.count, group.share, group.lastMedian, group.lastIqr, group.topRate, group.delta]), [
    ["rec_pause", 2, 50, 3000, 0, 100, 1500],
    ["none", 2, 50, 1500, 500, 0, 0],
  ]);
  assert.equal(tagBreakdown(data.slice(2), "ll_fault")[0].delta, null);
  assert.equal(tagBreakdown([], "ll_fault").length, 0);
});

test("case correlations require 25 paired inspections, handle ties, and keep missing cases separate", () => {
  const data = Array.from({ length: 25 }, (_, i) => solve({
    id: String(i), inspectionTime: i * 100, phases: [i * 200, (24 - i) * 100], tags: { case_class: "pix" },
  }));
  const result = correlationsByCase([...data, solve({ id: "missing", inspectionTime: null }), solve({ id: "other", inspectionTime: 100, tags: { case_class: "pih" } })]);
  const pix = result.find((group) => group.value === "pix")!;
  assert.equal(pix.pairedCount, 25);
  assert.equal(pix.first, 1);
  assert.equal(pix.last, -1);
  assert.equal(correlationsByCase(data.slice(0, 24))[0].first, null);
  assert.equal(result.find((group) => group.value === untagged)!.pairedCount, 0);
  assert.equal(result.find((group) => group.value === "pih")!.first, null);
  assert.equal(correlationsByCase(data.map((item) => ({ ...item, inspectionTime: 100 })))[0].first, null);
});
