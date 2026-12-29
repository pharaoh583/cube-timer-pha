import { strict as assert } from "node:assert";
import { test } from "node:test";
import { canRecordPhase, timerKeyTransition } from "./timerKeyboard.ts";

type KeyInput = Parameters<typeof timerKeyTransition>[1];
type TimerContext = Parameters<typeof timerKeyTransition>[2];

const ready: TimerContext = { status: "idle", settingsOpen: false, scrambleReady: true };
const key = (overrides: Partial<KeyInput> = {}): KeyInput => ({
  type: "keydown",
  code: "Space",
  repeat: false,
  modified: false,
  isControl: false,
  ...overrides,
});

test("phase recordings allow the first press and enforce a 200 ms cooldown thereafter", () => {
  assert.equal(canRecordPhase(null, 0), true);
  assert.equal(canRecordPhase(1000, 1000), false);
  assert.equal(canRecordPhase(1000, 1199), false);
  assert.equal(canRecordPhase(1000, 1200), true);
  assert.equal(canRecordPhase(1200, 1399), false);
  assert.equal(canRecordPhase(1200, 1400), true);
});

test("Space arms on keydown and starts only on release", () => {
  for (const status of ["idle", "inspection"] as const) {
    const context = { ...ready, status };
    const down = timerKeyTransition(false, key(), context);
    assert.deepEqual(down, { armed: true, preventDefault: true, advance: false, cancel: false });
    const up = timerKeyTransition(down.armed, key({ type: "keyup" }), context);
    assert.deepEqual(up, { armed: false, preventDefault: true, advance: true, cancel: false });
  }
});

test("Space cannot start without an initial press and a ready scramble", () => {
  const unavailable = { ...ready, scrambleReady: false };
  const down = timerKeyTransition(false, key(), unavailable);
  assert.equal(down.armed, false);
  assert.equal(timerKeyTransition(down.armed, key({ type: "keyup" }), ready).advance, false);
  assert.equal(timerKeyTransition(false, key({ repeat: true }), ready).armed, false);
  assert.equal(timerKeyTransition(false, key({ type: "keyup" }), ready).advance, false);
});

test("any key advances a running solve once per press, not on repeat or release", () => {
  const running: TimerContext = { ...ready, status: "running" };
  for (const code of ["KeyA", "Space", "ArrowLeft", "ShiftLeft"]) {
    const down = timerKeyTransition(false, key({ code }), running);
    assert.equal(down.advance, true, code);
    assert.equal(down.preventDefault, true, code);
    assert.equal(timerKeyTransition(false, key({ code, repeat: true }), running).advance, false, code);
    assert.equal(timerKeyTransition(false, key({ type: "keyup", code }), running).advance, false, code);
  }
});

test("releasing the key that finished a solve does not start another", () => {
  const down = timerKeyTransition(false, key(), { ...ready, status: "running" });
  assert.equal(down.advance, true);
  const up = timerKeyTransition(down.armed, key({ type: "keyup" }), ready);
  assert.equal(up.advance, false);
  assert.equal(up.armed, false);
});

test("controls, modified keys, and settings do not start a timer", () => {
  for (const input of [
    key({ isControl: true }),
    key({ modified: true }),
    key({ code: "KeyA" }),
  ]) {
    assert.deepEqual(timerKeyTransition(false, input, ready), { armed: false, preventDefault: false, advance: false, cancel: false });
  }
  assert.equal(timerKeyTransition(false, key(), { ...ready, settingsOpen: true }).armed, false);
  assert.equal(timerKeyTransition(true, key({ type: "keyup", isControl: true }), ready).advance, false);
  assert.equal(timerKeyTransition(true, key({ type: "keyup" }), { ...ready, settingsOpen: true }).advance, false);
  assert.equal(timerKeyTransition(false, key({ code: "KeyA" }), { ...ready, status: "running", settingsOpen: true }).advance, false);
});

test("focused controls receive keys during a solve while Escape still cancels", () => {
  const running: TimerContext = { ...ready, status: "running" };
  for (const code of ["Space", "Enter", "Tab"]) {
    assert.deepEqual(timerKeyTransition(true, key({ code, isControl: true }), running),
      { armed: false, preventDefault: false, advance: false, cancel: false });
  }
  assert.equal(timerKeyTransition(false, key({ code: "Escape", isControl: true }), running).cancel, true);
});

test("releasing another key preserves an armed Space press", () => {
  const transition = timerKeyTransition(true, key({ type: "keyup", code: "KeyA" }), ready);
  assert.deepEqual(transition, { armed: true, preventDefault: false, advance: false, cancel: false });
  assert.equal(timerKeyTransition(transition.armed, key({ type: "keyup" }), ready).advance, true);
});

test("Escape cancels inspection and running solves instead of advancing", () => {
  for (const status of ["inspection", "running"] as const) {
    const context = { ...ready, status };
    const down = timerKeyTransition(true, key({ code: "Escape" }), context);
    assert.deepEqual(down, { armed: false, preventDefault: true, advance: false, cancel: true });
    assert.equal(timerKeyTransition(down.armed, key({ type: "keyup" }), ready).advance, false);
    assert.equal(timerKeyTransition(false, key({ code: "Escape", repeat: true }), context).cancel, false);
    assert.equal(timerKeyTransition(false, key({ code: "Escape", type: "keyup" }), context).cancel, false);
  }
  assert.equal(timerKeyTransition(false, key({ code: "Escape" }), ready).cancel, false);
  assert.equal(timerKeyTransition(false, key({ code: "Escape" }), { ...ready, status: "running", settingsOpen: true }).cancel, false);
});
