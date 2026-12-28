import { useMemo, useState } from "react";
import { analysisLayouts, eventAnalysis, quantile, type AnalysisLayout } from "@/lib/eventAnalysis";
import { filterTaggedSolves, type TagFilters } from "@/lib/solveTags";
import { deviation, formatTime, type Solve } from "@/lib/stats";
import { TagFilterControls, TagInsights } from "./TagInsights";

const time = (value: number | null) => value === null ? "—" : `${formatTime(value)} s`;

function ScatterPlot({ label, points }: { label: string; points: { id: string; inspection: number; phase: number }[] }) {
  const maxX = points.reduce((max, point) => Math.max(max, point.inspection), 1000);
  const maxY = points.reduce((max, point) => Math.max(max, point.phase), 1000);
  return <section className="event-analysis-section">
    <h4>Inspection vs. {label}</h4>
    {!points.length ? <p>No solves with recorded inspection yet.</p> : <>
      <svg className="scatter-plot" viewBox="0 0 320 180" role="img" aria-label={`Inspection versus ${label}; ${points.length} points. Data values follow the chart.`}>
        <line x1="42" y1="12" x2="42" y2="145" /><line x1="42" y1="145" x2="305" y2="145" />
        <text x="42" y="160">0</text><text x="305" y="160" textAnchor="end">{formatTime(maxX)} s</text>
        <text x="38" y="16" textAnchor="end">{formatTime(maxY)}</text><text x="38" y="145" textAnchor="end">0</text>
        <text x="173" y="177" textAnchor="middle">Inspection (seconds)</text>
        {points.map((point) => <circle key={point.id} cx={42 + point.inspection / maxX * 263} cy={145 - point.phase / maxY * 133} r="4"><title>{`Inspection ${formatTime(point.inspection)} s; ${label} ${formatTime(point.phase)} s`}</title></circle>)}
      </svg>
      <p>Each dot is one solve: farther right means a longer inspection; higher means a longer {label} phase. Overlapping dots may hide multiple solves. A pattern suggests an association, not its cause.</p>
      <details><summary>Show {label} plot data</summary><ul className="analysis-list">{points.map((point) => <li key={point.id}>Inspection {formatTime(point.inspection)} s · {label} {formatTime(point.phase)} s</li>)}</ul></details>
    </>}
  </section>;
}

export default function EventAnalysis({ solves, layout, onConfigure, disabled }: { solves: Solve[]; layout: AnalysisLayout; onConfigure: () => void; disabled: boolean }) {
  const [tagFilters, setTagFilters] = useState<TagFilters>({});
  const filteredSolves = useMemo(() => layout === "skewb-layers" ? filterTaggedSolves(solves, tagFilters) : solves, [solves, layout, tagFilters]);
  const analysis = useMemo(() => eventAnalysis(filteredSolves, layout), [filteredSolves, layout]);
  const labels = analysisLayouts[layout].phases;
  const is333 = layout === "333-cfop";
  const correlations = is333
    ? analysis.correlations.filter((item) => item.firstIndex === 0 && (item.secondIndex === 1 || item.secondIndex === 2 || item.second === "Total"))
    : analysis.correlations;
  const crossValues = analysis.matching.map((solve) => solve.phases[0]);
  const slowCross = analysis.matching.length >= 4 ? quantile(crossValues, 0.75) : null;
  const longInspection = analysis.inspected.filter(({ solve, inspection }) =>
    typeof solve.inspectionLimit === "number" && Number.isFinite(solve.inspectionLimit) && solve.inspectionLimit > 0 && inspection >= solve.inspectionLimit * 2 / 3);
  const longAndSlow = slowCross === null ? null : longInspection.filter(({ solve }) => solve.phases[0] > slowCross).length;
  const short = analysis.inspected.filter(({ inspection }) => inspection < 4000);
  const longer = analysis.inspected.filter(({ inspection }) => inspection >= 4000);
  const crossDeviation = (items: typeof short) => items.length >= 2 ? deviation(items.map(({ solve }) => solve.phases[0])) : null;
  const maxMedian = analysis.phaseSummary.reduce((max, phase) => Math.max(max, phase.median ?? 0), 0);
  return <section className="panel event-analysis" aria-label={`${is333 ? "3×3" : "Skewb"} detailed analysis`}>
    <div className="panel-heading"><div><div className="eyebrow muted">PRACTICE INSIGHTS</div><h3>{is333 ? "3×3" : "Skewb"} detailed analysis</h3></div><button className="outline-button" type="button" disabled={disabled} onClick={onConfigure}>Configure</button></div>
    <p>{analysis.matching.length} {analysis.matching.length === 1 ? "solve" : "solves"} recorded with this event&apos;s named phase layout. Generic-phase solves are excluded.</p>
    <details className="analysis-guide"><summary>How to read practice insights</summary>
      <p>Use the phase summary to see where time is spent and how consistent each phase is. Compare the plots and correlations for patterns, then review flagged scrambles and try a relevant drill. Results are descriptive, not diagnoses; gather more solves before drawing conclusions.</p>
      {is333
        ? <p><strong>Cross</strong> is the opening cross; <strong>F2L</strong> is the first two layers; <strong>OLL</strong> orients the last layer; <strong>PLL</strong> permutes the last layer. The layout records total F2L, not individual pairs.</p>
        : <p><strong>First layer</strong> is the opening layer and <strong>last layer</strong> is the remaining part of the solve. Record the split consistently at the same boundary.</p>}
      <p>Only solves recorded with this event&apos;s named layout are included. Plots and correlations involving inspection need a recorded inspection; sample sizes can therefore differ. A dash means a value cannot be calculated from the available data.</p>
    </details>
    {!is333 && <TagFilterControls filters={tagFilters} onFiltersChange={setTagFilters} />}
    {!analysis.matching.length ? <p>No matching named-layout solves. Check the filters or enable the named split layout in settings and record a solve.</p> : <>
      {!is333 && <TagInsights solves={analysis.matching} />}
      <section className="event-analysis-section"><h4>Phase summary</h4>
        <p><strong>Median</strong> is the middle time. <strong>IQR</strong> is the spread of the middle 50% of times; a larger IQR means less consistency. <strong>Median share</strong> is the middle percentage of a solve spent in that phase. <strong>High outliers</strong> count unusually slow phase times above Q3 + 1.5 × IQR, where Q3 is the 75th percentile.</p>
        <div className="insights-table-wrap"><table className="stats-table insights-table"><thead><tr><th scope="col">PHASE</th><th scope="col">MEDIAN</th><th scope="col">IQR</th><th scope="col">MED. SHARE</th><th scope="col">HIGH OUTLIERS</th></tr></thead><tbody>
          {analysis.phaseSummary.map((phase) => <tr key={phase.name}><th scope="row">{phase.name}</th><td>{time(phase.median)}</td><td>{time(phase.iqr)}</td><td>{phase.share === null ? "—" : `${phase.share.toFixed(1)}%`}</td><td>{phase.highOutliers}</td></tr>)}
        </tbody></table></div>
        <p>Median shares are calculated separately for each phase, so they need not add to 100%; zero-time solves are excluded from shares. Outliers and IQRs can be misleading with small samples.</p>
        <h4 className="analysis-chart-heading">Median phase times</h4>
        <p>Longer bars indicate more time typically spent in that phase. Each bar is scaled against the largest median, not the total solve time.</p>
        <ul className="median-bars" aria-label="Median phase time comparison">{analysis.phaseSummary.map((phase) => <li key={phase.name}><span>{phase.name}</span><span className="median-bar-track" aria-hidden="true"><span className="median-bar-fill" style={{ width: `${maxMedian > 0 && phase.median !== null ? phase.median / maxMedian * 100 : 0}%` }} /></span><strong>{time(phase.median)}</strong></li>)}</ul>
      </section>
      {is333 && <>
        <ScatterPlot label="Cross" points={analysis.inspected.map(({ solve, inspection }) => ({ id: solve.id, inspection, phase: solve.phases[0] }))} />
        <ScatterPlot label="Total F2L" points={analysis.inspected.map(({ solve, inspection }) => ({ id: solve.id, inspection, phase: solve.phases[1] }))} />
        <p>F2L first-pair time is unavailable: the selected four-phase layout records total F2L, not individual pairs.</p>
        <section className="event-analysis-section"><h4>Inspection and cross consistency</h4>
          <p>Under 4 s: {short.length} solves; cross standard deviation {time(crossDeviation(short))}. At least 4 s: {longer.length} solves; cross standard deviation {time(crossDeviation(longer))}. Standard deviation needs at least two solves per group.</p>
          <p>Standard deviation measures how much cross times vary around their group&apos;s mean. Compare the groups only when each has enough solves; a larger value means more variation, not necessarily a slower cross.</p>
          <p>Long inspection (at least ⅔ of the saved limit) with cross above the 75th percentile: {longAndSlow === null ? "needs at least four labelled solves" : `${longAndSlow} of ${longInspection.length} long-inspection solves with a saved limit`}.</p>
          <p>The 75th percentile is the point at or below which about 75% of labelled cross times fall. The count excludes inspections without a saved limit and uses a strict threshold above that point.</p>
          <p>First vs. last {analysis.halfCount} labelled solves: median F2L {time(analysis.earlyF2L)} vs. {time(analysis.lateF2L)}. The middle solve is omitted when the count is odd.</p>
          <p>These are the earliest and latest halves of the selected event&apos;s labelled solves. A higher later median can be worth investigating, but does not by itself establish fatigue.</p>
        </section>
      </>}
      {!is333 && <>
        <ScatterPlot label="First layer" points={analysis.inspected.map(({ solve, inspection }) => ({ id: solve.id, inspection, phase: solve.phases[0] }))} />
        <ScatterPlot label="Last layer" points={analysis.inspected.map(({ solve, inspection }) => ({ id: solve.id, inspection, phase: solve.phases[1] }))} />
      </>}
      <section className="event-analysis-section"><h4>Spearman rank correlations</h4>
        <p><strong>Pair</strong> names the two measurements, <strong>N</strong> is their number of paired solves, and <strong>ρ</strong> (rho) ranges from −1 to +1. Positive values mean higher values tend to occur together; negative values mean one tends to decrease as the other increases. Near zero means little consistent ranked trend, not necessarily no relationship.</p>
        <p>Pairwise samples exclude missing inspection times. A dash means too few pairs or no variation; correlation does not establish cause, and small samples can be misleading.</p>
        <table className="stats-table insights-table"><thead><tr><th scope="col">PAIR</th><th scope="col">N</th><th scope="col">ρ</th></tr></thead><tbody>
          {correlations.map((item) => <tr key={`${item.first}-${item.second}`}><th scope="row">{item.first} / {item.second}</th><td>{item.count}</td><td>{item.value === null ? "—" : item.value.toFixed(3)}</td></tr>)}
        </tbody></table>
      </section>
      <section className="event-analysis-section"><h4>Potential anomalies</h4>
        <p>{analysis.flags.length} flagged {analysis.flags.length === 1 ? "solve" : "solves"}. {is333 ? "Flags use the 1.5 × IQR fences for inspection and each phase." : "Flags indicate phase time under 0.15 s or split drift over 0.25 s."}</p>
        <p>{is333 ? "These fences flag unusually low or high values, not just slow ones. The count is of solves, even when several measurements are flagged." : "Split drift is the absolute difference between the total and the sum of phase times."} A flag is a prompt to inspect the solve, not proof of an error.</p>
        {!is333 && <p>Timer-generated phases sum to the total by construction, so drift alone cannot detect missed or misplaced splits. DNF penalties and split-count errors are not recorded.</p>}
        {analysis.flags.length > 0 && <details><summary>Show flagged solves and scrambles</summary><ul className="analysis-list">{analysis.flags.map(({ solve, reasons }) => <li key={solve.id}>{new Date(solve.date).toLocaleString()} · {time(solve.time)} · {reasons.join(", ")}<br />{solve.scramble || "Scramble unavailable"}</li>)}</ul></details>}
      </section>
      <section className="event-analysis-section"><h4>Drill ideas</h4>
        {is333 ? <ul className="analysis-list"><li>Variable cross and weak inspection relationship: practice planning and executing the cross without looking.</li><li>If F2L worsens later, try breaks or slower, smoother turning.</li><li>Review scrambles around OLL or PLL outliers for recognition problems.</li><li>Long inspection with a slow cross, or short inspection with variable cross, can suggest planning practice—not prove the cause.</li></ul>
          : <ul className="analysis-list"><li>Variable first layer and weak inspection relationship: practice planning the layer and a one-look cue before turning.</li><li>Last-layer outliers with a steady first layer: review cases and practice recognition or sledge/hedge cancellations.</li><li>Investigate unusually short phases or drift before attributing them to turning technique.</li></ul>}
        <p>These are prompts for investigation, not automatic diagnoses.</p>
      </section>
    </>}
    <p>Layout: {labels.join(" → ")}. Inspection is optional; no DNF penalties are tracked.</p>
  </section>;
}
