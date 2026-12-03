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
      colors: {
        surface: {
          DEFAULT: "#FFFFFF",
          raised: "#F4F7F1",
        },
        // Brand rose — components keep `blue-*` class names for CTAs
        blue: {
          50: "#F0F6F1",
          100: "#DCEBDF",
          200: "#B6D3BD",
          300: "#7FAF8B",
          400: "#2F6F40",
          500: "#245C33",
          600: "#1C4D2A",
          700: "#153D21",
          800: "#10301A",
          900: "#0B2412",
          950: "#071A0C",
        },
        neutral: {
          50: "#FAFBF8",
          100: "#EEF2EB",
          200: "#DDE4D9",
          300: "#C2CCBE",
          400: "#97A293",
          500: "#6E7C70",
          600: "#56645A",
          700: "#3f4a41",
          800: "#29322B",
          900: "#12241A",
          950: "#0A140E",
        },
        slate: {
          50: "#FAFBF8",
          100: "#EEF2EB",
          200: "#DDE4D9",
          300: "#C2CCBE",
          400: "#97A293",
          500: "#6E7C70",
          600: "#56645A",
          700: "#3f4a41",
          800: "#29322B",
          900: "#12241A",
          950: "#0A140E",
        },
        gray: {
          50: "#FAFBF8",
          100: "#EEF2EB",
          200: "#DDE4D9",
          300: "#C2CCBE",
          400: "#97A293",
          500: "#6E7C70",
          600: "#56645A",
          700: "#3f4a41",
          800: "#29322B",
          900: "#12241A",
          950: "#0A140E",
        },
        red: { 50: "#FEF2F2", 100: "#FEE2E2", 600: "#DC2626" },
        green: { 50: "#ECFDF3", 100: "#D1FAE5", 600: "#059669", 700: "#047857" },
        orange: { 50: "#FFF7ED", 600: "#EA580C" },
        amber: {
          50: "#FFFBEB",
          electric: "#1C4D2A",
        },
        // Semantic aliases reused across the storefront
        obsidian: "#FFFFFF",
        charcoal: "#FFFFFF",
        espresso: "#F4F7F1",
        gold: {
          DEFAULT: "#1C4D2A",
          soft: "#2F6F40",
          deep: "#153D21",
        },
        copper: {
          DEFAULT: "#1C4D2A",
          light: "#7FAF8B",
          dark: "#10301A",
          ember: "#245C33",
        },
        titanium: {
          DEFAULT: "#12241A",
          muted: "#56645A",
          dark: "#DDE4D9",
        },
        petal: {
          DEFAULT: "#FFFFFF",
          soft: "#F4F7F1",
          deep: "#E4ECE0",
        },
        ink: "#12241A",
        // Lyrish logo colours
        forest: {
          DEFAULT: "#123B1C",
          light: "#1C4D2A",
          deep: "#0B2A13",
        },
        cream: "#F8F3E6",
        sage: {
          DEFAULT: "#5E7A6E",
          soft: "#A8BDB2",
        },
        emerald: {
          abyss: "#F4F7F1",
        },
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
