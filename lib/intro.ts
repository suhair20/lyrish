/**
 * Lets heavy page work (the 3D rail) wait until the opening animation is over, so the two
 * don't fight for the main thread and the intro stays smooth and quick to skip.
 */
export const INTRO_DONE_EVENT = "lyrish:intro-done";

function introFinished() {
  const root = document.documentElement.classList;
  if (root.contains("intro-done")) return true;
  // Seen earlier this session (and not a forced preview): the intro never plays.
  if (root.contains("intro-seen") && !root.contains("intro-preview")) return true;
  return false;
}

/** Called by IntroPage once it is gone (or skipped). */
export function markIntroDone() {
  document.documentElement.classList.add("intro-done");
  window.dispatchEvent(new Event(INTRO_DONE_EVENT));
}

/** Resolves once the intro is over; never waits longer than `maxWait` ms. */
export function whenIntroDone(maxWait = 6000): Promise<void> {
  if (typeof window === "undefined" || introFinished()) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      window.removeEventListener(INTRO_DONE_EVENT, done);
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(done, maxWait);
    window.addEventListener(INTRO_DONE_EVENT, done);
  });
}
