/**
 * Colour themes. Each sets the CSS variables in app/globals.css ("Colour themes");
 * <html data-theme="..."> picks one ("classic" has no attribute).
 *
 * Visitors choose between the `public` themes from the header (ThemeMenu); the choice is
 * remembered in their browser. Set `public: false` to keep a theme out of the header; it can
 * still be opened with ?theme=<id>, which also shows a preview panel (ThemeSwitcher).
 *
 * DEFAULT_THEME is what a first-time visitor sees.
 */
export const THEMES = [
  { id: "ivory", label: "Ivory", note: "Warm ivory, charcoal, crimson, green", public: true, swatch: ["#F8F1E3", "#171717", "#A31C1B"] },
  { id: "classic", label: "Classic", note: "Green & white", public: true, swatch: ["#F4F8F1", "#1C4D2A", "#12241A"] },
  { id: "mocha", label: "Mocha Gold", note: "Mocha brown, champagne gold, burnt amber", public: true, swatch: ["#5B4632", "#F4D9A0", "#C8792C"] },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

export const DEFAULT_THEME: ThemeId = "ivory";
/** localStorage: the visitor's chosen theme. */
export const THEME_KEY = "lyrish_theme";
/** localStorage: set while trying themes with ?theme=..., shows the preview panel. */
export const THEME_PREVIEW_KEY = "lyrish_theme_preview";

export const PUBLIC_THEMES = THEMES.filter((t) => t.public);

export const isTheme = (v: unknown): v is ThemeId => THEMES.some((t) => t.id === v);

export function currentTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (isTheme(saved)) return saved;
  } catch {}
  return DEFAULT_THEME;
}

/** Switch the page to a theme and remember it. */
export function setTheme(id: ThemeId) {
  const root = document.documentElement;
  if (id === "classic") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", id);
  try {
    if (id === DEFAULT_THEME) localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, id);
  } catch {}
  window.dispatchEvent(new CustomEvent("lyrish-theme", { detail: id }));
}

/**
 * Runs in <head> before the page paints, so there is no flash of the wrong colours.
 * Keep it dependency-free: it is inlined as a string.
 */
export const themeBootScript = `try{var d=document.documentElement,ids=${JSON.stringify(THEMES.map((t) => t.id))},k="${THEME_KEY}",q=new URLSearchParams(location.search).get("theme");if(q&&ids.indexOf(q)>-1){localStorage.setItem("${THEME_PREVIEW_KEY}","1");if(q==="${DEFAULT_THEME}")localStorage.removeItem(k);else localStorage.setItem(k,q)}var t=localStorage.getItem(k);if(ids.indexOf(t)<0)t="${DEFAULT_THEME}";if(t!=="classic")d.setAttribute("data-theme",t)}catch(e){d.setAttribute("data-theme","${DEFAULT_THEME}")}`;
