import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          50: "#f6f7f9",
          100: "#eceef2",
          200: "#d5d9e2",
          300: "#b0b8c7",
          400: "#8590a6",
          500: "#66708a",
          600: "#515971",
          700: "#42485c",
          800: "#2b2f3d",
          900: "#181b24",
          950: "#0d0f15",
        },
        arc: {
          50: "#eefcf6",
          100: "#d5f7e8",
          200: "#aeecd4",
          300: "#78dcbc",
          400: "#42c49f",
          500: "#22a985",
          600: "#16886c",
          700: "#146d59",
          800: "#145748",
          900: "#12483c",
        },
        surface: "#fbfbfa",
      },
      fontFamily: {
        display: ["var(--font-display)", "ui-sans-serif", "system-ui"],
        body: ["var(--font-body)", "ui-sans-serif", "system-ui"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(13,15,21,0.04), 0 8px 24px -12px rgba(13,15,21,0.12)",
        soft: "0 1px 2px rgba(13,15,21,0.06)",
      },
      borderRadius: {
        xl2: "1.25rem",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.35s ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
