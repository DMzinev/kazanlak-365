import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        limestone: "var(--bg-limestone)",
        surface: "var(--bg-surface)",
        muted: "var(--bg-muted)",
        ink: "var(--ink-primary)",
        "ink-muted": "var(--ink-muted)",
        rose: {
          DEFAULT: "var(--accent-rose)",
          soft: "var(--accent-rose-soft)",
        },
        royal: {
          DEFAULT: "var(--accent-royal)",
          soft: "var(--accent-royal-soft)",
        },
        gold: {
          DEFAULT: "var(--accent-gold)",
          soft: "var(--accent-gold-soft)",
        },
        pine: {
          DEFAULT: "var(--accent-pine)",
          soft: "var(--accent-pine-soft)",
        },
        border: "var(--border-stone)",
      },
      fontFamily: {
        display: ["var(--font-display)", "Segoe UI", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "Segoe UI", "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "16px",
        pill: "9999px",
      },
    },
  },
  plugins: [],
};

export default config;
