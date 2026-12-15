import { useEffect, useState } from "react";
import type { DayOutcome } from "../../routine/routine";

export type TearPhase = "idle" | "tearing" | "broken-tearing";

// Safety net: a missed `animationend` must never leave the torn sheet on top.
const TEAR_TIMEOUT_MS = 1200;

/** The tear plays only when the routine ends while the page is open, never on a reopened day. */
export function phaseFor(
  from: DayOutcome,
  to: DayOutcome,
  reducedMotion: boolean,
): TearPhase {
  if (reducedMotion || from !== "open") return "idle";
  if (to === "done") return "tearing";
  return to === "closed" ? "broken-tearing" : "idle";
}

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Drives the tear of today's page. The phase is derived while rendering so the
 * done page never shows a frame without its sheet; it ends on the sheet's
 * `animationend`, at once under reduced motion.
 */
export function useTear(outcome: DayOutcome): {
  phase: TearPhase;
  showToday: boolean;
  setShowToday(v: boolean): void;
} {
  const [seen, setSeen] = useState(outcome);
  const [phase, setPhase] = useState<TearPhase>("idle");
  const [showToday, setShowToday] = useState(false);

  if (seen !== outcome) {
    setSeen(outcome);
    setPhase(phaseFor(seen, outcome, prefersReducedMotion()));
    // A day that ends reopens on its done page, not on the list.
    if (seen === "open") setShowToday(false);
  }

  useEffect(() => {
    if (phase === "idle") return;
    const end = () => setPhase("idle");
    const onEnd = (e: AnimationEvent) => {
      if (e.animationName.startsWith("tear-")) end();
    };
    window.addEventListener("animationend", onEnd);
    const timer = setTimeout(end, TEAR_TIMEOUT_MS);
    return () => {
      window.removeEventListener("animationend", onEnd);
      clearTimeout(timer);
    };
  }, [phase]);

  return { phase, showToday, setShowToday };
}
