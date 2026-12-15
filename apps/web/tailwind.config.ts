import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/**/*.{ts,tsx}",
    "../../packages/core/src/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        neutral: {
          50: "#fffcf6",
          100: "#fbf3e5",
          200: "#e9decc",
          300: "#d7cbb8",
          400: "#a1a6af",
          500: "#687185",
          600: "#505c72",
          700: "#394966",
          800: "#203655",
          900: "#102342",
          950: "#07142c",
        },
        pitch: {
          50: "#fff5f1",
          100: "#ffe5df",
          200: "#ffc9bd",
          300: "#ffa798",
          400: "#ff887a",
          500: "#e44337",
          600: "#be201b",
          700: "#a21916",
          800: "#831915",
          900: "#631717",
          950: "#411010",
        },
        volt: {
          300: "#ffb2a3",
          400: "#ff887a",
          500: "#f04b41",
          600: "#c8231e",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgb(0 0 0 / 0.04), 0 4px 16px -6px rgb(0 0 0 / 0.06)",
        "card-hover": "0 2px 4px rgb(0 0 0 / 0.05), 0 12px 32px -8px rgb(0 0 0 / 0.12)",
        glow: "0 0 0 1px rgb(197 32 27 / 0.22), 0 8px 32px -8px rgb(197 32 27 / 0.35)",
        "glow-live": "0 0 0 1px rgb(239 68 68 / 0.25), 0 8px 28px -8px rgb(239 68 68 / 0.35)",
      },
      animation: {
        "pulse-live": "pulse 1.6s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "fade-up": "fade-up 0.45s cubic-bezier(0.16, 1, 0.3, 1) both",
        shimmer: "shimmer 1.8s linear infinite",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          from: { backgroundPosition: "200% 0" },
          to: { backgroundPosition: "-200% 0" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
