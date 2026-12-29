export type TimerStatus = "idle" | "inspection" | "running";

const phaseCooldownMs = 200;

export function canRecordPhase(lastPhaseTime: number | null, now: number): boolean {
  return lastPhaseTime === null || now - lastPhaseTime >= phaseCooldownMs;
}

type KeyInput = {
  type: "keydown" | "keyup";
  code: string;
  repeat: boolean;
  modified: boolean;
  isControl: boolean;
};

type TimerContext = {
  status: TimerStatus;
  settingsOpen: boolean;
  scrambleReady: boolean;
};

type KeyTransition = {
  armed: boolean;
  preventDefault: boolean;
  advance: boolean;
  cancel: boolean;
};

export function timerKeyTransition(armed: boolean, input: KeyInput, context: TimerContext): KeyTransition {
  if (input.type === "keydown") {
    if (context.settingsOpen) return { armed, preventDefault: false, advance: false, cancel: false };
    if (context.status !== "idle" && input.code === "Escape") {
      return { armed: false, preventDefault: true, advance: false, cancel: !input.repeat };
    }
    if (input.isControl) return { armed: false, preventDefault: false, advance: false, cancel: false };
    if (context.status === "running") return { armed, preventDefault: true, advance: !input.repeat, cancel: false };
    if (input.code !== "Space" || input.modified) {
      return { armed, preventDefault: false, advance: false, cancel: false };
    }
    return { armed: armed || (!input.repeat && context.scrambleReady), preventDefault: true, advance: false, cancel: false };
  }

  if (input.code !== "Space") return { armed, preventDefault: false, advance: false, cancel: false };
  const advance = armed && context.status !== "running" && !context.settingsOpen && !input.isControl;
  return { armed: false, preventDefault: advance, advance, cancel: false };
}
