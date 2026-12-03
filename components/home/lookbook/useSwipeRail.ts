"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Drag / swipe handling for a carousel that is positioned by an active index.
 * While dragging, `drag` is the pixel offset; on release it settles on the nearest
 * index (with a little momentum) through `onSettle`.
 */
export function useSwipeRail({
  count,
  step,
  active,
  onSettle,
  enabled = true,
}: {
  count: number;
  step: number;
  active: number;
  onSettle: (index: number) => void;
  enabled?: boolean;
}) {
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  const live = useRef({ count, step, active, onSettle });
  live.current = { count, step, active, onSettle };

  const pointer = useRef<{
    startX: number;
    startY: number;
    lastX: number;
    lastT: number;
    vel: number;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);

  const onMove = useCallback((e: PointerEvent) => {
    const p = pointer.current;
    if (!p) return;
    const dx = e.clientX - p.startX;
    if (!p.moved) {
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(e.clientY - p.startY)) return;
      p.moved = true;
      setDragging(true);
    }
    const now = performance.now();
    p.vel = p.vel * 0.6 + ((e.clientX - p.lastX) / Math.max(1, now - p.lastT)) * 0.4;
    p.lastX = e.clientX;
    p.lastT = now;

    const { active: a, step: s, count: n } = live.current;
    let v = a - dx / s;
    if (v < 0) v *= 0.35;
    if (v > n - 1) v = n - 1 + (v - (n - 1)) * 0.35;
    setDrag((a - v) * s);
  }, []);

  const onEnd = useCallback(
    (e: PointerEvent) => {
      const p = pointer.current;
      pointer.current = null;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
      if (!p?.moved) return;

      suppressClick.current = true;
      const { active: a, step: s, count: n, onSettle: settle } = live.current;
      const momentum = e.type === "pointercancel" ? 0 : p.vel * 200;
      const dx = e.clientX - p.startX;
      settle(clamp(Math.round(a - (dx + momentum) / s), 0, n - 1));
      setDrag(0);
      setDragging(false);
    },
    [onMove]
  );

  const onPointerDown = (e: React.PointerEvent) => {
    if (!enabled) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    suppressClick.current = false;
    pointer.current = {
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastT: performance.now(),
      vel: 0,
      moved: false,
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
  };

  useEffect(
    () => () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
    },
    [onMove, onEnd]
  );

  /** Call at the top of a click handler: true when the click was really the end of a drag. */
  const wasDrag = () => {
    if (!suppressClick.current) return false;
    suppressClick.current = false;
    return true;
  };

  return { drag, dragging, onPointerDown, wasDrag };
}
