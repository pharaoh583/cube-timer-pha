import { useMemo, useState } from "react";
import { correlationsByCase, tagBreakdown } from "@/lib/tagAnalysis";
import { invalidTag, tagLabel, tagOptions, tagValue, untagged, type SolveTags, type TagDimension, type TagFilters } from "@/lib/solveTags";
import { formatTime, type Solve } from "@/lib/stats";

const dimensions: { value: TagDimension; label: string }[] = [
  { value: "ll_fault", label: "Last-layer fault" },
  { value: "insp_mode", label: "Inspection mode" },
  { value: "case_class", label: "Case class" },
];

const displayTime = (value: number | null) => value === null ? "—" : `${value < 0 ? "−" : ""}${formatTime(Math.abs(value))} s`;

function TagSelect({ dimension, value, all, onChange }: { dimension: TagDimension; value: string; all?: boolean; onChange: (value: string) => void }) {
  const optional = dimension === "insp_mode" || dimension === "case_class";
  return <select value={value} onChange={(e) => onChange(e.target.value)}>
    {all && <option value="">All</option>}
    {optional && <option value={untagged}>Not tagged</option>}
    {tagOptions[dimension].map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    {(all || value === invalidTag) && <option value={invalidTag}>Invalid saved tag</option>}
  </select>;
}

export function SolveTagsEditor({ solve, onChange }: { solve: Solve; onChange: (tags: SolveTags) => void }) {
  const invalid = dimensions.some(({ value }) => tagValue(solve, value) === invalidTag);
  const update = (dimension: TagDimension, value: string) => {
    const tags = { ...solve.tags };
    if (value === untagged && (dimension === "insp_mode" || dimension === "case_class")) {
      delete tags[dimension];
      onChange(tags);
      return;
    }
    const option = tagOptions[dimension].find((item) => item.value === value);
    if (!option) { console.error("Invalid tag selection:", dimension, value); return; }
    onChange({ ...tags, [dimension]: option.value });
  };
  return <section className="solve-tags" aria-label="Skewb solve tags">
    <h3 className="details-label">Solve tags</h3>
    <p>Changes save automatically. Leave the default fault unless something went wrong; inspection mode and case class are optional.</p>
    {invalid && <p role="alert">A saved tag is invalid. Choose a valid value to correct it.</p>}
    {dimensions.map(({ value, label }) => <label className="tag-field" key={value}><span>{label}</span><TagSelect dimension={value} value={tagValue(solve, value)} onChange={(next) => update(value, next)} /></label>)}
  </section>;
}

export function TagFilterControls({ filters, onFiltersChange }: { filters: TagFilters; onFiltersChange: (filters: TagFilters) => void }) {
  return <section className="event-analysis-section"><h4>Filter by solve tags</h4>
    <p>Filters apply to all Practice Insights below, not the dashboard statistics or Inspection insights. Older untagged solves use fault “None”.</p>
    <div className="tag-filter-grid">{dimensions.map(({ value, label }) => <label className="tag-field" key={value}><span>{label}</span><TagSelect dimension={value} value={filters[value] ?? ""} all onChange={(next) => onFiltersChange({ ...filters, [value]: next })} /></label>)}</div>
  </section>;
}

export function TagInsights({ solves }: { solves: Solve[] }) {
  const [dimension, setDimension] = useState<TagDimension>("ll_fault");
  const [showCases, setShowCases] = useState(false);
  const breakdown = useMemo(() => tagBreakdown(solves, dimension), [solves, dimension]);
  const cases = useMemo(() => showCases ? correlationsByCase(solves) : [], [solves, showCases]);
  return <section className="event-analysis-section"><h4>Compare solve tags</h4>
    <label className="tag-field tag-group-select"><span>Group by</span><select value={dimension} onChange={(e) => {
      const selected = dimensions.find((item) => item.value === e.target.value);
      if (selected) setDimension(selected.value);
      else console.error("Invalid tag grouping:", e.target.value);
    }}>{dimensions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
    <p>All values use the filtered, named-layout Skewb solves. Share is the group&apos;s percentage of those solves. The tail rate is the percentage in each group at or above the overall last-layer 75th percentile; ties are included. Δ compares each fault&apos;s last-layer median with “None” and is unavailable if no “None” solves remain.</p>
    <div className="insights-table-wrap"><table className="stats-table insights-table tag-analysis-table"><thead><tr><th scope="col">TAG</th><th scope="col">N</th><th scope="col">SHARE</th><th scope="col">FL MEDIAN</th><th scope="col">FL IQR</th><th scope="col">LL MEDIAN</th><th scope="col">LL IQR</th><th scope="col">LL TAIL</th>{dimension === "ll_fault" && <th scope="col">Δ VS NONE</th>}</tr></thead><tbody>
      {breakdown.map((group) => <tr key={group.value}><th scope="row">{tagLabel(dimension, group.value)}</th><td>{group.count}</td><td>{group.share.toFixed(1)}%</td><td>{displayTime(group.firstMedian)}</td><td>{displayTime(group.firstIqr)}</td><td>{displayTime(group.lastMedian)}</td><td>{displayTime(group.lastIqr)}</td><td>{group.topRate === null ? "—" : `${group.topRate.toFixed(1)}%`}</td>{dimension === "ll_fault" && <td>{displayTime(group.delta)}</td>}</tr>)}
    </tbody></table></div>
    <label className="tag-checkbox"><input type="checkbox" checked={showCases} onChange={(e) => setShowCases(e.target.checked)} /> Re-run inspection correlations by case class</label>
    {showCases && <><p>Each row needs at least 25 solves with recorded inspection for either correlation. A dash also appears if either measurement has no variation. “Not tagged” is not a known case class. Differences between overall and within-case correlations may suggest case mix, but do not prove a cause.</p>
      <div className="insights-table-wrap"><table className="stats-table insights-table"><thead><tr><th scope="col">CASE</th><th scope="col">SOLVES</th><th scope="col">PAIRED N</th><th scope="col">INSPECTION / FL ρ</th><th scope="col">INSPECTION / LL ρ</th></tr></thead><tbody>
        {cases.map((group) => <tr key={group.value}><th scope="row">{tagLabel("case_class", group.value)}</th><td>{group.count}</td><td>{group.pairedCount}</td><td>{group.first === null ? "—" : group.first.toFixed(3)}</td><td>{group.last === null ? "—" : group.last.toFixed(3)}</td></tr>)}
      </tbody></table></div>
    </>}
  </section>;
}
