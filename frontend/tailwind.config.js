/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "rgb(var(--t-canvas) / <alpha-value>)",
        panel: "rgb(var(--t-panel) / <alpha-value>)",
        sidebar: "rgb(var(--t-sidebar) / <alpha-value>)",
        stone: "rgb(var(--t-stone) / <alpha-value>)",
        surface: "rgb(var(--t-surface) / <alpha-value>)",
        ink: "rgb(var(--t-ink) / <alpha-value>)",
        "ink-hover": "rgb(var(--t-ink-hover) / <alpha-value>)",
        prose: "rgb(var(--t-prose) / <alpha-value>)",
        umber: "rgb(var(--t-umber) / <alpha-value>)",
        muted: "rgb(var(--t-muted) / <alpha-value>)",
        bronze: "rgb(var(--t-bronze) / <alpha-value>)",
        carmine: "rgb(var(--t-carmine) / <alpha-value>)",
        "danger-bg": "rgb(var(--t-danger-bg) / <alpha-value>)",
        "danger-hover": "rgb(var(--t-danger-hover) / <alpha-value>)",
        sage: "rgb(var(--t-sage) / <alpha-value>)",
        "card-back": "rgb(var(--t-card-back) / <alpha-value>)",
        "card-line": "rgb(var(--t-card-line) / <alpha-value>)",
        // Legacy aliases mapped to semantic tokens
        obsidian: "rgb(var(--t-canvas) / <alpha-value>)",
        velvet: "rgb(var(--t-surface) / <alpha-value>)",
        gold: "rgb(var(--t-ink) / <alpha-value>)",
        oxblood: "rgb(var(--t-carmine) / <alpha-value>)",
        parchment: "rgb(var(--t-ink) / <alpha-value>)",
        ash: "rgb(var(--t-umber) / <alpha-value>)",
      },
      fontFamily: {
        display: ['"Cormorant Garamond"', "Georgia", "serif"],
        serif: ['"Cormorant Garamond"', "Georgia", "serif"],
        sans: ['"Plus Jakarta Sans"', "system-ui", "-apple-system", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      transitionTimingFunction: {
        ritual: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      boxShadow: {
        cast: "0 12px 28px -12px rgba(0, 0, 0, 0.28)",
        plate: "0 16px 40px -16px rgba(0, 0, 0, 0.22)",
      },
    },
  },
  plugins: [],
};
