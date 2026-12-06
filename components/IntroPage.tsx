"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import SvgLeaf from "@/components/intro/SvgLeaf";
import type { LeafScene } from "@/components/intro/leafScene";
import { markIntroDone } from "@/lib/intro";

/** sessionStorage key; the inline script in app/layout.tsx reads the same key. */
export const INTRO_SEEN_KEY = "lyrish_intro_v3";

const TIMING = {
  /**
   * Time from the 3D leaf starting until the intro dissolves: the leaf finishes unfolding
   * at ~1.5s (its timeline runs at 1.7x), then a short beat before the hand-off.
   * Kept short: visitors came for the shop.
   */
  threeLeaveAfter: 1900,
  svgLeaveAfter: 1700,
  /**
   * If three.js and the scene aren't ready by then, use the light SVG leaf instead.
   * Development builds ship three.js unminified and compile it on demand, so allow longer there.
   */
  loadBudget: process.env.NODE_ENV === "production" ? 1200 : 2500,
  /** Length of the dissolve into the homepage; matches .lyrish-intro-leaving in globals.css. */
  exit: 650,
};

type Mode = "pending" | "three" | "svg";

/**
 * Start downloading the 3D scene as soon as this module runs in the browser (before React
 * hydrates and effects fire), unless the intro was already seen this session.
 */
const leafModule = (() => {
  if (typeof window === "undefined") return null;
  const root = document.documentElement.classList;
  if (!root.contains("intro-preview") && root.contains("intro-seen")) return null;
  const p = import("@/components/intro/leafScene");
  p.catch(() => {}); // handled where it is used
  return p;
})();

/** Add ?intro=preview to any URL to replay the intro, ignoring the once-per-session check. */
const isPreview = () => {
  try {
    return new URLSearchParams(window.location.search).get("intro") === "preview";
  } catch {
    return false;
  }
};
const note = (msg: string) => console.info(`[Lyrish intro] ${msg}`);

/** Cheap capability check before downloading three.js. */
function canRender3D(): boolean {
  try {
    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    if (nav.connection?.saveData) return false;
    if (typeof nav.deviceMemory === "number" && nav.deviceMemory < 2) return false;
    if (typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency < 3) return false;
    const probe = document.createElement("canvas");
    const gl = (probe.getContext("webgl2") || probe.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/**
 * Opening animation, once per browser session, on warm ivory: a realistic 3D leaf grows on
 * its stem, unfolds from its midrib and floats for a moment, then the whole scene dissolves
 * into the homepage (which has been rendering underneath all along). No logo or text.
 */
export default function IntroPage() {
  const [phase, setPhase] = useState<"playing" | "leaving" | "done">("playing");
  const [mode, setMode] = useState<Mode>("pending");
  /** Once scripts run, this component owns the timing and the CSS safety net is switched off. */
  const [live, setLive] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<LeafScene | null>(null);

  const leave = useCallback(() => {
    setPhase((p) => (p === "playing" ? "leaving" : p));
  }, []);

  // Decide how to play: skip (already seen), 3D, or the light SVG fallback.
  useEffect(() => {
    setLive(true);
    if (!isPreview() && document.documentElement.classList.contains("intro-seen")) {
      setPhase("done");
      return;
    }
    try {
      sessionStorage.setItem(INTRO_SEEN_KEY, "1");
    } catch {}

    if (!canRender3D()) {
      note("this device can't render 3D smoothly, using the light leaf animation.");
      setMode("svg");
      return;
    }

    let cancelled = false;
    const budget = window.setTimeout(() => {
      if (!sceneRef.current) {
        cancelled = true;
        note("3D took too long to load, using the light leaf animation.");
        setMode("svg");
      }
    }, TIMING.loadBudget);

    const started = performance.now();
    (leafModule ?? import("@/components/intro/leafScene"))
      .then(({ createLeafScene }) => {
        if (cancelled || !canvasRef.current) return;
        const lite = window.matchMedia("(max-width: 640px), (pointer: coarse)").matches;
        const scene = createLeafScene(canvasRef.current, { lite });
        sceneRef.current = scene;
        window.clearTimeout(budget);
        if (process.env.NODE_ENV !== "production") {
          (window as unknown as { __lyrishLeaf?: LeafScene }).__lyrishLeaf = scene;
        }
        note(`playing the 3D leaf (ready ${Math.round(performance.now() - started)} ms after the page started its scripts).`);
        setMode("three");
        scene.start();
      })
      .catch((err) => {
        if (!cancelled) {
          note(`3D failed to start (${err?.message ?? err}), using the light leaf animation.`);
          cancelled = true;
          setMode("svg");
        }
      });

    return () => {
      cancelled = true;
      window.clearTimeout(budget);
    };
  }, []);

  // Leave on schedule once we know what is playing.
  useEffect(() => {
    if (mode === "pending" || phase !== "playing") return;
    const timer = window.setTimeout(leave, mode === "three" ? TIMING.threeLeaveAfter : TIMING.svgLeaveAfter);
    return () => window.clearTimeout(timer);
  }, [mode, phase, leave]);

  useEffect(() => {
    // Any key, scroll or tap skips straight to the shop.
    const skip = () => leave();
    window.addEventListener("keydown", skip);
    window.addEventListener("wheel", skip, { passive: true });
    window.addEventListener("touchmove", skip, { passive: true });
    return () => {
      window.removeEventListener("keydown", skip);
      window.removeEventListener("wheel", skip);
      window.removeEventListener("touchmove", skip);
    };
  }, [leave]);

  useEffect(() => {
    if (phase !== "leaving") return;
    const timer = window.setTimeout(() => setPhase("done"), TIMING.exit);
    return () => window.clearTimeout(timer);
  }, [phase]);

  // Free the GPU as soon as the intro is gone.
  useEffect(() => {
    if (phase !== "done") return;
    markIntroDone(); // the page can start its heavy work now
    sceneRef.current?.dispose();
    sceneRef.current = null;
  }, [phase]);
  useEffect(() => () => sceneRef.current?.dispose(), []);

  if (phase === "done") return null;

  return (
    <div
      onClick={leave}
      className={`lyrish-intro fixed inset-0 z-[300] flex items-center justify-center overflow-hidden ${
        phase === "leaving" ? "lyrish-intro-leaving" : ""
      } ${live ? "il-live" : ""}`}
    >
      <div className="il-glow" aria-hidden />

      <div className="il-stage relative flex items-center justify-center" aria-hidden>
        {(mode === "pending" || mode === "three") && (
          <canvas
            ref={canvasRef}
            className={`block h-[min(64svh,560px)] w-[min(48svh,430px)] transition-opacity duration-500 ${
              mode === "three" ? "opacity-100" : "opacity-0"
            }`}
          />
        )}
        {mode === "svg" && <SvgLeaf />}
      </div>

      <button
        type="button"
        onClick={leave}
        className="il-skip absolute bottom-6 right-6 rounded-full px-4 py-2 text-[11px] font-medium uppercase tracking-[0.2em] text-[#7A6E5C] transition-colors hover:bg-[#1C4D2A]/5 hover:text-[#1C4D2A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1C4D2A]/30 sm:bottom-8 sm:right-8"
      >
        Skip
      </button>
    </div>
  );
}
