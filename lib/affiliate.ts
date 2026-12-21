/**
 * Booking partners — OFF while the site is in its AdSense re-review window (Phase 2,
 * 2026-12-21).
 *
 * The slot on the city page is built and rendered now, but as a plain checklist with
 * no link, no iframe, no script and no tracking pixel. The flag below is the only
 * switch: it must stay `false` until AdSense is approved and the owner confirms, then
 * a single Vercel environment variable (`NEXT_PUBLIC_AFFILIATE_ENABLED=true`) turns
 * on the partner buttons and the disclosure line on the next deploy.
 *
 * Rules when the flag is ON (kept here so the code cannot drift):
 *   · every earning link is `<a href={partner.url} target="_blank"
 *     rel="sponsored noopener noreferrer">` — `sponsored` is mandatory;
 *   · partner URLs live only in this file, never in the sitemap, canonical or hreflang;
 *   · internal links (`/city/*`, `/compare/*`) never carry `?aff=`/`?utm_` parameters
 *     (the Phase 1 clean-URL rule);
 *   · the disclosure line is shown above the checklist/links only while the flag is ON
 *     (`affiliateDisclosure(lang)`), and nowhere while it is OFF.
 *
 * OFF means: no external link of any kind in the BookingSlot HTML.
 */

export const AFFILIATE_ENABLED = (process.env.NEXT_PUBLIC_AFFILIATE_ENABLED ?? "false").trim() === "true";

export type AffiliatePartner = {
  id: string;
  /** the button label in each language */
  label: { en: string; ko: string };
  /** the booking URL, with whatever affiliate parameters the partner requires */
  url: string;
};

/** empty by design while OFF — no partner is configured yet */
export const PARTNERS: AffiliatePartner[] = [];

/** the disclosure line (design memo §3-3) — only rendered while AFFILIATE_ENABLED is true */
export function affiliateDisclosure(lang: "en" | "ko"): string {
  return lang === "ko"
    ? "이 칸의 예약 링크는 제휴 링크예요. 이를 통해 예약하시면 추가 비용 없이 WhereSunny가 수수료를 받을 수 있어요. 페이지의 날씨 데이터·순위·가격에는 영향을 주지 않아요."
    : "Booking links in this box are affiliate links. If you book through one, WhereSunny may earn a commission at no extra cost to you. It never changes the weather data, rankings or prices shown on this page.";
}

/** the four-line checklist shown whether the flag is ON or OFF */
export function bookingChecklist(lang: "en" | "ko"): string[] {
  return lang === "ko"
    ? [
        "핵심 수치 표에서 그 주의 비일수·mm를 다시 확인하세요(10년 평균).",
        "짐 싸기 전에 낮 최고·밤 최저 기온을 확인하세요.",
        "52주 표에서 내 나라 공휴일이 낀 주를 확인하세요.",
        "데이터 집계 2026-01 · 페이지 검토·갱신 2026-12.",
      ]
    : [
        "Re-check that week's rainy days and mm in the Key numbers table (10-year normals).",
        "Compare the day high and night low before packing.",
        "Check your own public holidays on the 52-week grid.",
        "Data aggregated 2026-01 · page reviewed and updated 2026-12.",
      ];
}
