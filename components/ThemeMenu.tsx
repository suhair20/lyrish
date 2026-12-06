"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Leaf, Moon, Sun } from "lucide-react";
import { DEFAULT_THEME, PUBLIC_THEMES, THEMES, currentTheme, setTheme, type ThemeId } from "@/lib/theme";

const LIGHT: ThemeId[] = ["aurora-light", "ivory", "rich"];
const iconFor = (id: ThemeId) => (id === "classic" ? Leaf : LIGHT.includes(id) ? Sun : Moon);

/** Header button that lets shoppers pick a colour theme (the public ones in lib/theme.ts). */
export default function ThemeMenu({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [theme, setThemeState] = useState<ThemeId>(DEFAULT_THEME);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setThemeState(currentTheme());
    const onChange = (e: Event) => setThemeState((e as CustomEvent<ThemeId>).detail);
    window.addEventListener("lyrish-theme", onChange);
    return () => window.removeEventListener("lyrish-theme", onChange);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const Icon = iconFor(theme);
  const label = THEMES.find((t) => t.id === theme)?.label ?? "Theme";

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Theme: ${label}. Change theme`}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-neutral-100"
      >
        <Icon className="h-[18px] w-[18px]" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Theme"
          className="absolute right-0 top-full z-50 mt-3 max-h-[min(70vh,560px)] w-64 overflow-y-auto overscroll-contain rounded-2xl border border-neutral-200 bg-surface p-1.5 text-ink shadow-elevate"
        >
          <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-titanium-muted">Theme</p>
          {PUBLIC_THEMES.map((t) => {
            const ItemIcon = iconFor(t.id);
            const on = theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="menuitemradio"
                aria-checked={on}
                onClick={() => {
                  setTheme(t.id);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                  on ? "bg-neutral-100" : "hover:bg-neutral-50"
                }`}
              >
                <span className="flex shrink-0 overflow-hidden rounded-full ring-1 ring-black/10">
                  {t.swatch.map((c) => (
                    <span key={c} className="h-6 w-2.5" style={{ backgroundColor: c }} />
                  ))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-sm font-medium">
                    <ItemIcon className="h-3.5 w-3.5 text-titanium-muted" /> {t.label}
                  </span>
                  <span className="block truncate text-[11px] text-titanium-muted">{t.note}</span>
                </span>
                {on && <Check className="h-4 w-4 shrink-0 text-gold" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
