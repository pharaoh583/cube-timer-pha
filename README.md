# Cubicle

A cube timer for 3×3, 4×4 and Skewb built with Next.js.

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000. Solves and settings are stored locally in the browser, separately by event; clearing browser storage removes them.

Press and release Space to start. When inspection is enabled, release Space to start inspection, then press and release Space again to begin solving. Inspection overtime is displayed but does not apply penalties. During a solve, press any key except Escape to record a phase; the final press ends the solve. After recording a phase, the next phase cannot be recorded for 200 ms, including when using the timer button. Press Escape during inspection or a solve to cancel without saving. The solve breakdown highlights the current phase and shows its running time alongside completed phase times. Configure 1–10 phases and an optional 1–60 second inspection in settings. Use the trash button beside the timer to delete the latest solve, or delete individual solves from the recent solves list.

On a phone or tablet, tap the timer button to start inspection or a solve, record each phase, and finish the solve. Tap Cancel during inspection or a solve to discard it. The on-screen buttons also work with a mouse or keyboard.
When a button or form field is focused, its normal keyboard controls take precedence over the timer shortcuts (Escape still cancels).

The timer and recent statistics appear first; session and phase insights follow below, with event-specific Practice Insights underneath. On smaller screens the timer appears above the statistics.

Restart session clears the selected event's saved solves after confirmation; other events and timer settings are preserved. Restarting is unavailable during inspection or a solve.

The ao5, ao12 and ao100 use the most recent solves and trim the fastest and slowest 5% (rounded up). Mean and population standard deviation include all solves for the selected event. Phase analysis includes only solves with the currently configured number of phases; phase share is the mean of each solve's phase percentage.

Select a time in Recent solves to see its inspection time, scramble, scrambled puzzle, and individual phase times. Inspection time is the actual time from starting inspection until starting the solve, including overtime. Solves made with inspection off show "Inspection off"; older solves show "Not recorded" because their inspection times were not saved. Select a row in Phase insights to see the same statistics as the solve statistics, calculated for that phase using matching solves only. These details are unavailable while inspection or a solve is in progress.

Open Inspection insights for the selected event to compare mean solve and first-phase times across short (under one-third), medium (one-third to under two-thirds), and long (two-thirds or more) inspections relative to each solve's saved limit. The modal also shows inspection mean and population standard deviation, overtime frequency (strictly over the saved limit), and phase means and population standard deviations. First-phase and phase statistics use inspected solves with the currently configured number of phases. Comparisons show association, not causation. Solves without a recorded inspection are excluded; older inspected solves without a saved limit still contribute to inspection and phase statistics but cannot be included in the groups or overtime frequency. New inspected solves save their configured limit alongside their inspection time.

For event-specific analysis, enable named phases in settings for the selected event. This sets the phase count to four for 3×3 (cross, total F2L, OLL, PLL) or two for Skewb (first layer, last layer); press the phase button or key at each boundary. Only new solves recorded with the matching enabled layout are included; older unlabelled solves are not reinterpreted. Changing the phase count makes the layout inactive until it matches again. Inspection is optional, but inspection plots and correlations require a recorded inspection.

The detailed analysis includes an expandable reading guide, phase medians, linearly interpolated IQRs, median phase shares (excluding zero totals), upper outliers, a median-time bar chart, and pairwise Spearman rank correlations with average ranks for ties. For 3×3 it also plots inspection versus cross and total F2L, compares cross variability below and above four seconds of inspection, and compares early versus late F2L. The four-phase layout cannot provide individual F2L-pair times. For Skewb it plots inspection versus the first and last layers and flags phases under 0.15 seconds or split drift over 0.25 seconds; 3×3 flags inspection and phase values outside 1.5 × IQR fences. Timer-generated phases add up to the total by construction, so drift cannot identify missed or misplaced splits. DNF penalties and split-count errors are not tracked. Small samples and outliers can be misleading; the suggested drills are prompts, not diagnoses.

For Skewb, edit the latest solve's tags beside the timer after finishing; on smaller screens they appear below it. Use "Done tagging" to return keyboard focus to the timer. You can also select an older solve in Recent solves while the timer is idle to edit its last-layer fault, inspection mode, and case class. A toast confirms when tag edits are saved locally; tagging is unavailable during inspection or a solve. New solves default to fault `none`; older solves without a fault tag are also interpreted as `none`. Inspection mode and case class remain untagged until selected. Previously saved split-quality tags are retained but no longer displayed or used in analysis.

Skewb Practice Insights can filter by any tag. These controls affect only that section, not overall dashboard statistics or the Inspection insights modal. The tag comparison groups matching named-layout solves by the selected dimension and shows first- and last-layer medians and IQRs, group share, and the fraction at or above the filtered population's last-layer 75th percentile. The fault comparison also shows the median difference from fault `none` when that baseline is present. Optional within-case inspection correlations require at least 25 paired inspection/phase observations per case; missing case tags are grouped separately. A difference from the overall correlation can suggest case mix, but does not establish a cause. DNF and +2 outcomes are not tracked.

Scrambles are generated on the Next.js server by [cubing.js](https://js.cubing.net/cubing/), so the timer needs a running server to get new scrambles.

Run unit tests with `npm test` (Node.js 22.18 or later).
