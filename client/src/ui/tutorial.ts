import { hideTutorialCue, showTutorialCue, startTutorialCues } from "../render/tutorialCues";

const BANNER_MS = 4500;
const GAP_MS = 5000;

type Step = "move" | "gather" | "build";

const done: Record<Step, boolean> = {
  move: false,
  gather: false,
  build: false,
};

const STEPS: { id: Step; text: string }[] = [
  { id: "move", text: "Press WASD to move" },
  { id: "gather", text: "Left click to gather resources" },
  { id: "build", text: "Press Q to activate building mode" },
];

let hint: HTMLElement | undefined;
let waitingFor: Step | undefined;
let timer = 0;
let started = false;

export function noteTutorialAction(step: Step): void {
  done[step] = true;
  if (waitingFor === step) {
    waitingFor = undefined;
    hideHint();
    scheduleNext(STEPS.findIndex((entry) => entry.id === step) + 1);
  }
}

export function startOnboarding(sessionId: string): void {
  if (started) {
    return;
  }
  started = true;
  startTutorialCues(sessionId);
  const el = document.getElementById("tutorial-hint");
  if (el instanceof HTMLElement) {
    hint = el;
  }
  window.setTimeout(() => {
    scheduleNext(0);
  }, BANNER_MS);
}

function scheduleNext(index: number): void {
  window.clearTimeout(timer);
  waitingFor = undefined;
  hideHint();
  const step = STEPS[index];
  if (!step) {
    return;
  }
  timer = window.setTimeout(() => {
    if (done[step.id]) {
      scheduleNext(index + 1);
      return;
    }
    waitingFor = step.id;
    showHint(step.text, step.id);
  }, GAP_MS);
}

function showHint(text: string, step: Step): void {
  if (!hint) {
    return;
  }
  hint.textContent = text;
  hint.hidden = false;
  showTutorialCue(step);
}

function hideHint(): void {
  hideTutorialCue();
  if (hint) {
    hint.hidden = true;
  }
}

const KEEP_UNLOCKS_MS = 4500;
let keepUnlocksTimer = 0;

export function showKeepUnlocksHint(): void {
  const el = document.getElementById("keep-unlocks-hint");
  if (!(el instanceof HTMLElement)) {
    return;
  }
  el.textContent = "Sign up to keep your unlocks";
  el.hidden = false;
  window.clearTimeout(keepUnlocksTimer);
  keepUnlocksTimer = window.setTimeout(() => {
    el.hidden = true;
  }, KEEP_UNLOCKS_MS);
}
