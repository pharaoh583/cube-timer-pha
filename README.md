# Cubicle

A cube timer for 3×3, 4×4 and Skewb built with Next.js.

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000. Solves and settings are stored locally in the browser, separately by event; clearing browser storage removes them.

Press and release Space to start. When inspection is enabled, release Space to start inspection, then press and release Space again to begin solving. Inspection overtime is displayed but does not apply penalties. During a solve, press any key except Escape to record a phase; the final press ends the solve. Press Escape during inspection or a solve to cancel without saving. The solve breakdown highlights the current phase and shows its running time alongside completed phase times. Configure 1–10 phases and an optional 1–60 second inspection in settings. Delete individual solves from the recent solves list.

On a phone or tablet, tap the timer button to start inspection or a solve, record each phase, and finish the solve. Tap Cancel during inspection or a solve to discard it. The on-screen buttons also work with a mouse or keyboard.
When a button or form field is focused, its normal keyboard controls take precedence over the timer shortcuts (Escape still cancels).

Restart session clears the selected event's saved solves after confirmation; other events and timer settings are preserved. Restarting is unavailable during inspection or a solve.

The ao5, ao12 and ao100 use the most recent solves and trim the fastest and slowest 5% (rounded up). Mean and population standard deviation include all solves for the selected event. Phase analysis includes only solves with the currently configured number of phases; phase share is the mean of each solve's phase percentage.

Select a time in Recent solves to see its inspection time, scramble, scrambled puzzle, and individual phase times. Inspection time is the actual time from starting inspection until starting the solve, including overtime. Solves made with inspection off show "Inspection off"; older solves show "Not recorded" because their inspection times were not saved. Select a row in Phase insights to see the same statistics as the solve statistics, calculated for that phase using matching solves only. These details are unavailable while inspection or a solve is in progress.

Scrambles are generated on the Next.js server by [cubing.js](https://js.cubing.net/cubing/), so the timer needs a running server to get new scrambles.

Run unit tests with `npm test` (Node.js 22.18 or later).
