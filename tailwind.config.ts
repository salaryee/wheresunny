import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        /* one canvas, one card, one border line (2026-12-22 unified tokens) */
        bg: "#FFFFFF",
        card: "#FFFFFF",
        ink: "#0F1728",
        ink2: "#334155",
        muted: "#475569",
        muted2: "#64748B",
        line: "#E5E8EB",
        "line-soft": "#EEF1F4",
        /* signature accent (v2): charcoal ink + line-gold amber — deep amber text on a
           sunlit tint, gold for the active dot, #0F1728 for primary buttons/active chips */
        accent: "#B45309",
        "accent-soft": "#FFFBEB",
        "accent-line": "#FDE68A",
        gold: "#F59E0B",
        /* one status pair (green) */
        good: "#027A48",
        "good-soft": "#ECFDF3",
        /* legacy key kept for older screens, pointed at the same accent */
        sky: "#B45309",
        "sky-soft": "#FFFBEB",
        /* legacy semantic keys kept for older screens */
        amber: "#F5A524",
        "amber-deep": "#A85B00",
        "amber-soft": "#F1F5F9",
        "amber-line": "#E5E8EB",
        rain: "#6E9BC7",
        "rain-soft": "#F2F4F6",
      },
      fontFamily: {
        sans: ["InterVar", "PretendardVar", "system-ui", "-apple-system", "sans-serif"],
      },
      /* Unified type scale — 12 · 14 · 16 · 18 · 22 · 28, plus the home hero H1 at 26
         (26px keeps the two-line KO/EN home title at 360px; tightly tracked -0.045em) */
      fontSize: {
        hero: ["26px", { lineHeight: "1.22" }],
        t12: ["12px", { lineHeight: "1.4" }],
        t14: ["14px", { lineHeight: "1.45" }],
        t16: ["16px", { lineHeight: "1.35" }],
        t18: ["18px", { lineHeight: "1.3" }],
        t22: ["22px", { lineHeight: "1.2" }],
        t28: ["28px", { lineHeight: "1.2" }],
      },
      /* Unified radius scale — exactly three steps: 10 · 14 · 18 */
      borderRadius: { chip: "10px", control: "14px", card: "18px" },
      boxShadow: {
        /* shadow minimised: cards are carried by the 1px border, not a drop shadow */
        card: "0 1px 2px rgba(15,23,40,.04)",
        sheet: "0 -12px 40px -12px rgba(15,23,40,.22)",
      },
      maxWidth: { screen: "440px" },
    },
  },
  plugins: [],
};

export default config;
