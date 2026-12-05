import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

/**
 * Holiday Tribe brand (holidaytribe.ai): near-black inks, two accents and a warm gold.
 *   Lime #D0FF00  primary brand: energy and action (CTAs, active nav, selected tabs, "Add to trip").
 *   Teal #00E8E4  secondary: calm information (links, status, progress, Avni, Captain Console, selection states).
 *   Gold #C4956A  the human touch: Captain, premium callouts. Red stays reserved for SOS and emergencies.
 * Rule of thumb: never put lime and teal on the same element. Lime is a verb, teal is a noun.
 *
 * Semantic tokens (background, card, primary, muted, accent, border, ...) are CSS variables that
 * flip between light and dark in globals.css, so most components are theme-aware with no `dark:`
 * prefix. The gold tints (50/100/600/700) are variables too; 200-500 are fixed because they are
 * used on always-dark surfaces (hero images, header).
 */
const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    container: { center: true, padding: "1rem" },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        // Holiday Tribe brand (fixed values, do not change with the theme)
        ink: {
          DEFAULT: "#0A0A0A",
          soft: "#0F0F0F",
          raised: "#1A1A1A",
          line: "#282828",
        },
        lime: {
          DEFAULT: "#D0FF00",
          bright: "#E0FF4D",
        },
        // Secondary accent. DEFAULT and bright are fixed (fills, glows, anything on a dark surface).
        // Bright teal fails contrast as text on a light surface (about 1.4:1), so text, icons, borders and
        // focus states on theme surfaces use `ink` (deep teal in light mode, bright teal in dark mode,
        // 5.9:1 and 13:1 against the page) and soft tinted panels use `wash`. `deep` is the fixed light-mode value.
        teal: {
          DEFAULT: "#00E8E4",
          bright: "#00FFFB",
          deep: "#00706E",
          ink: "hsl(var(--teal-ink))",
          wash: "hsl(var(--teal-wash))",
        },
        mint: "#00FF9D",
        gold: {
          50: "hsl(var(--gold-50))",
          100: "hsl(var(--gold-100))",
          200: "#EAD3BC",
          300: "#DDB894",
          400: "#D0A57F",
          500: "#C4956A",
          600: "hsl(var(--gold-600))",
          700: "hsl(var(--gold-700))",
          DEFAULT: "#C4956A",
        },
        sev: {
          1: "#DC2626",
          2: "#EA7C1A",
          3: "#E0A800",
          // Sev 4 (follow-up) moved from blue to teal: the scale now cools from red to calm.
          4: "#00A5A1",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        // Inter for body copy, Plus Jakarta Sans for headings (closest free match to Instagram's UI type)
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        heading: ["var(--font-jakarta)", "var(--font-inter)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(10,10,10,0.04), 0 6px 20px -8px rgba(10,10,10,0.14)",
        lift: "0 10px 30px -10px rgba(10,10,10,0.45)",
        glow: "0 0 0 1px rgba(0,232,228,0.35), 0 8px 28px -8px rgba(0,232,228,0.45)",
      },
      keyframes: {
        "pulse-ring": {
          "0%": { transform: "scale(1)", opacity: "0.5" },
          "100%": { transform: "scale(1.35)", opacity: "0" },
        },
        "slide-up": {
          from: { transform: "translateY(12px)", opacity: "0" },
          to: { transform: "translateY(0)", opacity: "1" },
        },
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "page-in": {
          from: { transform: "translateY(8px)", opacity: "0" },
          to: { transform: "translateY(0)", opacity: "1" },
        },
        "img-in": {
          from: { opacity: "0", transform: "scale(1.04)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
      },
      animation: {
        "pulse-ring": "pulse-ring 1.8s cubic-bezier(0.2,0.6,0.4,1) infinite",
        "slide-up": "slide-up 0.35s ease-out both",
        "fade-in": "fade-in 0.3s ease-out both",
        "page-in": "page-in 0.28s cubic-bezier(0.2,0.7,0.3,1) both",
        "img-in": "img-in 0.6s ease-out both",
      },
    },
  },
  plugins: [animate],
};

export default config;
