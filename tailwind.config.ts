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
        alabaster: "#FAF8F5",
        stoneCard: "#FFFFFF",
        stoneBorder: "#ECE7DF",
        ink: "#1E2421",
        mutedInk: "#66706A",
        sage: {
          50: "#F1F7F4",
          100: "#DCECE5",
          500: "#4D7C6B",
          600: "#3E6557",
          700: "#2F4E43",
        },
        twilight: {
          50: "#F2F4FA",
          100: "#E1E6F5",
          500: "#48588E",
          600: "#374576",
          700: "#29345A",
        },
        amberWarm: {
          50: "#FDF7EE",
          100: "#FAEAD2",
          600: "#B86E1D",
          700: "#945613",
        },
        terracotta: {
          50: "#FDF2F2",
          100: "#FBE1E1",
          600: "#C04848",
          700: "#993434",
        },
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Display"',
          '"SF Pro Text"',
          '"Segoe UI"',
          "sans-serif",
        ],
      },
      boxShadow: {
        soft: "0 2px 12px rgba(30, 36, 33, 0.05)",
        sheet: "0 -6px 28px rgba(30, 36, 33, 0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
