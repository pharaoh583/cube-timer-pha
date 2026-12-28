import type { Solve } from "./stats.ts";

export const tagOptions = {
  ll_fault: [
    { value: "none", label: "None" },
    { value: "rec_pause", label: "Recognition pause" },
    { value: "2look", label: "Two-look" },
    { value: "regrip_lockup", label: "Regrip or lockup" },
    { value: "alg_error", label: "Algorithm error" },
  ],
  insp_mode: [
    { value: "normal", label: "Normal" },
    { value: "capped", label: "Capped" },
    { value: "overplan", label: "Overplan" },
  ],
  case_class: [
    { value: "l5c", label: "L5C" }, { value: "pnx", label: "PNX" },
    { value: "pnw", label: "PNW" }, { value: "pns", label: "PNS" },
    { value: "pno", label: "PNO" }, { value: "pncz", label: "PNCZ" },
    { value: "pnh", label: "PNH" }, { value: "pix", label: "PIX" },
    { value: "piw", label: "PIW" }, { value: "pis", label: "PIS" },
    { value: "pio", label: "PIO" }, { value: "picz", label: "PICZ" },
    { value: "pits", label: "PITS" }, { value: "pih", label: "PIH" },
  ],
} as const;

export type TagDimension = keyof typeof tagOptions;
export type SolveTags = { [K in TagDimension]?: (typeof tagOptions)[K][number]["value"] };
export type TagFilters = Partial<Record<TagDimension, string>>;
export const untagged = "__untagged";
export const invalidTag = "__invalid";

export function tagValue(solve: Pick<Solve, "tags">, dimension: TagDimension): string {
  const value = solve.tags?.[dimension];
  if (value === undefined) return dimension === "ll_fault" ? "none" : untagged;
  return tagOptions[dimension].some((option) => option.value === value) ? value : invalidTag;
}

export function tagLabel(dimension: TagDimension, value: string): string {
  if (value === untagged) return "Not tagged";
  if (value === invalidTag) return "Invalid saved tag";
  return tagOptions[dimension].find((option) => option.value === value)?.label ?? "Invalid saved tag";
}

export function filterTaggedSolves(solves: Solve[], filters: TagFilters): Solve[] {
  const dimensions: TagDimension[] = ["ll_fault", "insp_mode", "case_class"];
  return solves.filter((solve) =>
    dimensions.every((dimension) => !filters[dimension] || tagValue(solve, dimension) === filters[dimension]));
}
