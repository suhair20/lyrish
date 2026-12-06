"use client";

import { useEffect, useState } from "react";
import { Palette, X } from "lucide-react";
import { DEFAULT_THEME, THEMES, THEME_PREVIEW_KEY, currentTheme, setTheme, type ThemeId } from "@/lib/theme";

/**
 * Preview panel listing every theme, including ones visitors can't pick. Only appears after
 * the site was opened with ?theme=..., so shoppers never see it.
 */
export default function ThemeSwitcher() {
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [theme, setThemeState] = useState<ThemeId>(DEFAULT_THEME);

  useEffect(() => {
    try {
      setVisible(localStorage.getItem(THEME_PREVIEW_KEY) === "1");
    } catch {}
    setThemeState(currentTheme());
    const onChange = (e: Event) => setThemeState((e as CustomEvent<ThemeId>).detail);
    window.addEventListener("lyrish-theme", onChange);
    return () => window.removeEventListener("lyrish-theme", onChange);
  }, []);

  const exit = () => {
    try {
      localStorage.removeItem(THEME_PREVIEW_KEY);
    } catch {}
    setVisible(false);
  };

  if (!visible) return null;

  const label = THEMES.find((t) => t.id === theme)?.label;

  return (
    <div className="fixed right-3 top-1/2 z-[250] -translate-y-1/2 md:bottom-6 md:left-6 md:right-auto md:top-auto md:translate-y-0">
      {open ? (
        <div className="w-64 rounded-2xl border border-neutral-200 bg-surface p-3 text-ink shadow-elevate">
          <div className="flex items-center justify-between px-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-titanium-muted">Theme preview</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close theme preview"
              className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-neutral-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2 space-y-1.5">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id)}
                aria-pressed={theme === t.id}
                className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${
                  theme === t.id ? "bg-neutral-100 ring-1 ring-gold/60" : "hover:bg-neutral-50"
                }`}
              >
                <span className="flex shrink-0 overflow-hidden rounded-full ring-1 ring-black/10">
                  {t.swatch.map((c) => (
                    <span key={c} className="h-6 w-3" style={{ backgroundColor: c }} />
                  ))}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium">
                    {t.label}
                    {!t.public && <span className="ml-1.5 text-[10px] text-titanium-muted">(preview only)</span>}
                  </span>
                  <span className="block truncate text-[11px] text-titanium-muted">{t.note}</span>
                </span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={exit}
            className="mt-2 w-full rounded-xl px-2.5 py-2 text-[11px] font-medium text-titanium-muted hover:bg-neutral-50 hover:text-ink"
          >
            Hide this panel
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Theme preview: ${label}`}
          className="flex h-11 w-11 items-center justify-center gap-2 rounded-full border border-neutral-200 bg-surface text-[11px] font-semibold uppercase tracking-[0.16em] text-ink shadow-elevate md:w-auto md:px-4"
        >
          <Palette className="h-4 w-4 text-gold" />
          <span className="hidden md:inline">{label}</span>
        </button>
      )}
    </div>
  );
}
