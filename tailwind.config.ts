import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./context/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // Every colour is a CSS variable (see app/globals.css, "Colour themes"), so the
      // whole palette can switch with <html data-theme="...">.
      colors: {
        surface: {
          DEFAULT: "rgb(var(--c-surface) / <alpha-value>)",
          raised: "rgb(var(--c-surface-raised) / <alpha-value>)"
        },
        blue: {
          "50": "rgb(var(--c-blue-50) / <alpha-value>)",
          "100": "rgb(var(--c-blue-100) / <alpha-value>)",
          "200": "rgb(var(--c-blue-200) / <alpha-value>)",
          "300": "rgb(var(--c-blue-300) / <alpha-value>)",
          "400": "rgb(var(--c-blue-400) / <alpha-value>)",
          "500": "rgb(var(--c-blue-500) / <alpha-value>)",
          "600": "rgb(var(--c-blue-600) / <alpha-value>)",
          "700": "rgb(var(--c-blue-700) / <alpha-value>)",
          "800": "rgb(var(--c-blue-800) / <alpha-value>)",
          "900": "rgb(var(--c-blue-900) / <alpha-value>)",
          "950": "rgb(var(--c-blue-950) / <alpha-value>)"
        },
        neutral: {
          "50": "rgb(var(--c-neutral-50) / <alpha-value>)",
          "100": "rgb(var(--c-neutral-100) / <alpha-value>)",
          "200": "rgb(var(--c-neutral-200) / <alpha-value>)",
          "300": "rgb(var(--c-neutral-300) / <alpha-value>)",
          "400": "rgb(var(--c-neutral-400) / <alpha-value>)",
          "500": "rgb(var(--c-neutral-500) / <alpha-value>)",
          "600": "rgb(var(--c-neutral-600) / <alpha-value>)",
          "700": "rgb(var(--c-neutral-700) / <alpha-value>)",
          "800": "rgb(var(--c-neutral-800) / <alpha-value>)",
          "900": "rgb(var(--c-neutral-900) / <alpha-value>)",
          "950": "rgb(var(--c-neutral-950) / <alpha-value>)"
        },
        slate: {
          "50": "rgb(var(--c-neutral-50) / <alpha-value>)",
          "100": "rgb(var(--c-neutral-100) / <alpha-value>)",
          "200": "rgb(var(--c-neutral-200) / <alpha-value>)",
          "300": "rgb(var(--c-neutral-300) / <alpha-value>)",
          "400": "rgb(var(--c-neutral-400) / <alpha-value>)",
          "500": "rgb(var(--c-neutral-500) / <alpha-value>)",
          "600": "rgb(var(--c-neutral-600) / <alpha-value>)",
          "700": "rgb(var(--c-neutral-700) / <alpha-value>)",
          "800": "rgb(var(--c-neutral-800) / <alpha-value>)",
          "900": "rgb(var(--c-neutral-900) / <alpha-value>)",
          "950": "rgb(var(--c-neutral-950) / <alpha-value>)"
        },
        gray: {
          "50": "rgb(var(--c-neutral-50) / <alpha-value>)",
          "100": "rgb(var(--c-neutral-100) / <alpha-value>)",
          "200": "rgb(var(--c-neutral-200) / <alpha-value>)",
          "300": "rgb(var(--c-neutral-300) / <alpha-value>)",
          "400": "rgb(var(--c-neutral-400) / <alpha-value>)",
          "500": "rgb(var(--c-neutral-500) / <alpha-value>)",
          "600": "rgb(var(--c-neutral-600) / <alpha-value>)",
          "700": "rgb(var(--c-neutral-700) / <alpha-value>)",
          "800": "rgb(var(--c-neutral-800) / <alpha-value>)",
          "900": "rgb(var(--c-neutral-900) / <alpha-value>)",
          "950": "rgb(var(--c-neutral-950) / <alpha-value>)"
        },
        red: {
          "50": "rgb(var(--c-red-50) / <alpha-value>)",
          "100": "rgb(var(--c-red-100) / <alpha-value>)",
          "600": "rgb(var(--c-red-600) / <alpha-value>)"
        },
        green: {
          "50": "rgb(var(--c-green-50) / <alpha-value>)",
          "100": "rgb(var(--c-green-100) / <alpha-value>)",
          "600": "rgb(var(--c-green-600) / <alpha-value>)",
          "700": "rgb(var(--c-green-700) / <alpha-value>)"
        },
        orange: {
          "50": "rgb(var(--c-orange-50) / <alpha-value>)",
          "600": "rgb(var(--c-orange-600) / <alpha-value>)"
        },
        amber: {
          "50": "rgb(var(--c-amber-50) / <alpha-value>)",
          electric: "rgb(var(--c-amber-electric) / <alpha-value>)"
        },
        obsidian: "rgb(var(--c-obsidian) / <alpha-value>)",
        charcoal: "rgb(var(--c-charcoal) / <alpha-value>)",
        espresso: "rgb(var(--c-espresso) / <alpha-value>)",
        gold: {
          DEFAULT: "rgb(var(--c-gold) / <alpha-value>)",
          soft: "rgb(var(--c-gold-soft) / <alpha-value>)",
          deep: "rgb(var(--c-gold-deep) / <alpha-value>)"
        },
        copper: {
          DEFAULT: "rgb(var(--c-copper) / <alpha-value>)",
          light: "rgb(var(--c-copper-light) / <alpha-value>)",
          dark: "rgb(var(--c-copper-dark) / <alpha-value>)",
          ember: "rgb(var(--c-copper-ember) / <alpha-value>)"
        },
        titanium: {
          DEFAULT: "rgb(var(--c-titanium) / <alpha-value>)",
          muted: "rgb(var(--c-titanium-muted) / <alpha-value>)",
          dark: "rgb(var(--c-titanium-dark) / <alpha-value>)"
        },
        petal: {
          DEFAULT: "rgb(var(--c-petal) / <alpha-value>)",
          soft: "rgb(var(--c-petal-soft) / <alpha-value>)",
          deep: "rgb(var(--c-petal-deep) / <alpha-value>)"
        },
        ink: "rgb(var(--c-ink) / <alpha-value>)",
        forest: {
          DEFAULT: "rgb(var(--c-forest) / <alpha-value>)",
          light: "rgb(var(--c-forest-light) / <alpha-value>)",
          deep: "rgb(var(--c-forest-deep) / <alpha-value>)"
        },
        cream: "rgb(var(--c-cream) / <alpha-value>)",
        sage: {
          DEFAULT: "rgb(var(--c-sage) / <alpha-value>)",
          soft: "rgb(var(--c-sage-soft) / <alpha-value>)"
        },
        emerald: {
          abyss: "rgb(var(--c-emerald-abyss) / <alpha-value>)"
        },
        stage: {
          DEFAULT: "rgb(var(--c-stage) / <alpha-value>)",
          top: "rgb(var(--c-stage-top) / <alpha-value>)"
        },
        line: "rgb(var(--c-line) / <alpha-value>)",
        eyebrow: "rgb(var(--c-eyebrow) / <alpha-value>)",
        studio: {
          "1": "rgb(var(--c-studio-1) / <alpha-value>)",
          "2": "rgb(var(--c-studio-2) / <alpha-value>)",
          "3": "rgb(var(--c-studio-3) / <alpha-value>)",
          "4": "rgb(var(--c-studio-4) / <alpha-value>)"
        }
      },
      // Fills: on the dark theme a "white" card is dark and an "ink" button is green, while
      // text-white / text-ink keep their meaning.
      backgroundColor: {
        white: "rgb(var(--c-bg-white) / <alpha-value>)",
        ink: "rgb(var(--c-bg-ink) / <alpha-value>)",
        scrim: "rgb(var(--c-scrim) / <alpha-value>)",
      },
      gradientColorStops: {
        white: "rgb(var(--c-bg-white) / <alpha-value>)",
        ink: "rgb(var(--c-bg-ink) / <alpha-value>)",
        "ink-deep": "rgb(var(--c-bg-ink-deep) / <alpha-value>)",
      },
      fontFamily: {
        sans: ["var(--font-outfit)", "system-ui", "sans-serif"],
        display: ["var(--font-cormorant)", "Georgia", "serif"],
        body: ["var(--font-outfit)", "system-ui", "sans-serif"],
        serif: ["var(--font-cormorant)", "Georgia", "serif"],
        grotesk: ["var(--font-outfit)", "system-ui", "sans-serif"],
        poppins: ["var(--font-outfit)", "system-ui", "sans-serif"],
      },
      letterSpacing: {
        luxe: "0.18em",
      },
      opacity: Object.fromEntries(
        Array.from({ length: 101 }, (_, i) => [i, (i / 100).toString()])
      ),
      transitionDuration: {
        "400": "400ms",
        "600": "600ms",
        "800": "800ms",
      },
      boxShadow: {
        glass: "0 12px 40px -20px rgba(18, 36, 26, 0.12)",
        "glow-gold": "0 12px 28px -12px rgba(28, 77, 42, 0.35)",
        "glow-amber": "0 16px 36px -14px rgba(28, 77, 42, 0.28)",
        elevate: "0 24px 60px -28px rgba(18, 36, 26, 0.18)",
      },
      transitionTimingFunction: {
        spring: "cubic-bezier(0.34, 1.56, 0.64, 1)",
        liquid: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      keyframes: {
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(14px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slide: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
        levitate: {
          "0%, 100%": { transform: "translateY(-6px)" },
          "50%": { transform: "translateY(6px)" },
        },
        sheen: {
          "0%": { transform: "translateX(-140%) skewX(-18deg)" },
          "100%": { transform: "translateX(280%) skewX(-18deg)" },
        },
        "pulse-ring": {
          "0%": { transform: "scale(0.85)", opacity: "0.5" },
          "100%": { transform: "scale(1.35)", opacity: "0" },
        },
        "drift-glow": {
          "0%, 100%": { opacity: "0.35", transform: "scale(1)" },
          "50%": { opacity: "0.65", transform: "scale(1.08)" },
        },
        marquee: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
        "ken-burns": {
          "0%": { transform: "scale(1)" },
          "100%": { transform: "scale(1.08)" },
        },
        "soft-rise": {
          "0%": { opacity: "0", transform: "translateY(24px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        fadeUp: "fadeUp 0.7s ease-out both",
        fadeIn: "fadeIn 0.8s ease-out both",
        slide: "slide 20s linear infinite",
        levitate: "levitate 7s ease-in-out infinite",
        sheen: "sheen 1.1s ease-out",
        "pulse-ring": "pulse-ring 2.4s ease-out infinite",
        "drift-glow": "drift-glow 8s ease-in-out infinite",
        marquee: "marquee 40s linear infinite",
        "ken-burns": "ken-burns 14s ease-out forwards",
        "soft-rise": "soft-rise 0.9s cubic-bezier(0.22, 1, 0.36, 1) both",
      },
    },
  },
  plugins: [],
};

export default config;
