import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // 名前は ink-50=最暗(テキスト) / ink-950=最明(背景) のままにし、
        // 値だけライトモード用に反転する。既存の class をそのまま使える。
        ink: {
          50: "#0a0a0a",
          100: "#1a1a1a",
          200: "#3a3a3a",
          300: "#6a6a6a",
          400: "#9a9a9a",
          500: "#c8c8c8",
          600: "#dcdcdc",
          700: "#e6e6e6",
          800: "#ededed",
          900: "#f5f5f5",
          950: "#ffffff",
        },
      },
      fontFamily: {
        sans: [
          "var(--font-sans)",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Hiragino Sans",
          "Noto Sans JP",
          "sans-serif",
        ],
        serif: [
          "var(--font-serif)",
          "ui-serif",
          "Georgia",
          "Cambria",
          "Times New Roman",
          "serif",
        ],
        mono: [
          "var(--font-mono)",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "monospace",
        ],
      },
      letterSpacing: {
        "ultra-wide": "0.32em",
      },
    },
  },
  plugins: [],
};

export default config;
