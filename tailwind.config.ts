import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        pitch: {
          50: "#f0faf2",
          100: "#d8f3de",
          200: "#b4e6c0",
          300: "#7dd294",
          400: "#45b566",
          500: "#249a48",
          600: "#167b37",
          700: "#13622e",
          800: "#124e27",
          900: "#104021",
        },
        sun: {
          400: "#ffc857",
          500: "#f5a623",
          600: "#e08810",
        },
        sky: {
          400: "#5ec8f2",
          500: "#2aa9e0",
          600: "#1a8abc",
        },
        ink: {
          700: "#1e3a2f",
          800: "#142820",
          900: "#0b1a14",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 8px 24px rgba(18, 78, 39, 0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
