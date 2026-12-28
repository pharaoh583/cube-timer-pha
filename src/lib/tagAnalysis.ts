import { quantile, spearman, validInspection } from "./eventAnalysis.ts";
import { tagValue, type TagDimension } from "./solveTags.ts";
import type { Solve } from "./stats.ts";

function groupsByTag(solves: Solve[], dimension: TagDimension): Map<string, Solve[]> {
  const groups = new Map<string, Solve[]>();
  for (const solve of solves) {
    const value = tagValue(solve, dimension);
    const group = groups.get(value);
    if (group) group.push(solve);
    else groups.set(value, [solve]);
  }
  return groups;
}

export function tagBreakdown(solves: Solve[], dimension: TagDimension) {
  const groups = groupsByTag(solves, dimension);
  const threshold = quantile(solves.map((solve) => solve.phases[1]), 0.75);
  const baseline = quantile((groups.get("none") ?? []).map((solve) => solve.phases[1]), 0.5);
  return [...groups].map(([value, group]) => {
    const first = group.map((solve) => solve.phases[0]);
    const last = group.map((solve) => solve.phases[1]);
    const firstQ1 = quantile(first, 0.25);
    const firstQ3 = quantile(first, 0.75);
    const lastQ1 = quantile(last, 0.25);
    const lastQ3 = quantile(last, 0.75);
    const lastMedian = quantile(last, 0.5);
    return {
      value,
      count: group.length,
      share: group.length / solves.length * 100,
      firstMedian: quantile(first, 0.5),
      firstIqr: firstQ1 === null || firstQ3 === null ? null : firstQ3 - firstQ1,
      lastMedian,
      lastIqr: lastQ1 === null || lastQ3 === null ? null : lastQ3 - lastQ1,
      topRate: threshold === null ? null : last.filter((value) => value >= threshold).length / group.length * 100,
      delta: dimension === "ll_fault" && lastMedian !== null && baseline !== null ? lastMedian - baseline : null,
    };
  }).sort((a, b) => (b.lastMedian ?? -Infinity) - (a.lastMedian ?? -Infinity));
}

export function correlationsByCase(solves: Solve[]) {
  return [...groupsByTag(solves, "case_class")].map(([value, group]) => {
    const paired = group.flatMap((solve) => {
      const inspection = validInspection(solve);
      return inspection === null ? [] : [{ inspection, first: solve.phases[0], last: solve.phases[1] }];
    });
    return {
      value,
      count: group.length,
      pairedCount: paired.length,
      first: paired.length >= 25 ? spearman(paired.map((item) => [item.inspection, item.first])) : null,
      last: paired.length >= 25 ? spearman(paired.map((item) => [item.inspection, item.last])) : null,
    };
  }).sort((a, b) => a.value.localeCompare(b.value));
}
