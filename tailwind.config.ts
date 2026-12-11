import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#F7F9FC",
        card: "#FFFFFF",
        ink: "#0B1220",
        ink2: "#2A3646",
        muted: "#64748B",
        muted2: "#8A97A8",
        line: "#E8EDF4",
        "line-soft": "#EFF3F8",
        sky: "#0A66D6",
        "sky-soft": "#EAF2FE",
        amber: "#F5A524",
        "amber-deep": "#A86000",
        "amber-soft": "#FFF6E3",
        "amber-line": "#FBE4B7",
        rain: "#6E9BC7",
        "rain-soft": "#E9F0F7",
        good: "#0C7C58",
      },
      fontFamily: {
        sans: ["InterVar", "PretendardVar", "system-ui", "-apple-system", "sans-serif"],
      },
      borderRadius: { card: "20px" },
      boxShadow: {
        card: "0 1px 2px rgba(13,26,45,.05), 0 12px 28px -18px rgba(13,26,45,.22)",
        sheet: "0 -12px 40px -12px rgba(13,26,45,.28)",
      },
      maxWidth: { screen: "440px" },
    },
  },
  plugins: [],
};

export default config;
