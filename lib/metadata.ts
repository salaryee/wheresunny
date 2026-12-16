import type { Metadata } from "next";
import { CITY_COUNT } from "./data";

export const SITE_URL = "https://wheresunny.app";

/* The title is the query a traveller types, not the slogan the brand likes: Google
   shows a result as "Best Time to Visit 239 Cities…", so that is what the line says,
   and the same string goes out on the share card. The emotional line ("Don't let rain
   ruin your trip") stays where it belongs — on the page itself, in the hero. */
export const VALUE_EN = `WhereSunny — Best Time to Visit ${CITY_COUNT} Cities (52-Week Weather)`;
export const VALUE_KO = `WhereSunny 웨어서니 — 해외여행 날씨 · 비 안 오는 주간 찾기`;

export const DESC_EN = `10 years of NASA weather and 30 years of WMO normals for ${CITY_COUNT} destinations — compare 52 weeks of rain and temperature and find the driest week to travel.`;
export const DESC_KO = `NASA 10년·WMO 30년 기상 데이터로 ${CITY_COUNT}개 도시의 52주 날씨를 한눈에. 도시별 건기·우기와 비가 가장 적은 여행 주간을 주 단위로 비교해 보세요.`;

/* KakaoTalk, X and Telegram keep a share card under the URL it was scraped from,
   for days, so a card that changed on the server still shows the picture those
   scrapers first saw. The query is the only cache key they honour: bump OG_V
   whenever the card itself changes. v=3 is the card that dropped the 100-point
   weather-fit score for rainy days, millimetres and the grade. v=4 is the one that
   says `10월 3주 · 주당 비 3일 · 31°/24°C`, shrinks a long city name to one line and
   gives a dry-but-cold week the winter pill. v=5 says `비 없는 주간으로` on the Korean
   home card. v=6 prints `주당 비 거의 없음` on a dry week instead of `주당 비 1일 미만`. */
export const OG_V = "7";
export const ogImage = (query: string) => `/api/og?${query}&v=${OG_V}`;

export const baseMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: VALUE_EN,
    template: "%s · WhereSunny",
  },
  description: DESC_EN,
  // Naver Search Advisor ownership: renders as
  // <meta name="naver-site-verification" content="..."> in both locale layouts.
  // Pinterest claims the same way, with its own name — the tag it handed over on
  // 2026-12-14 at pinterest.com/settings/claim (its value is public by design: it
  // is meant to sit in this HTML for Pinterest's crawler to read).
  verification: {
    other: {
      "naver-site-verification": "e5c0714a122f608a656349f695e088e9e38dd06b",
      "p:domain_verify": "64b7d8b42fe0cdfbb1a049ebefd7ddea",
    },
  },
  openGraph: {
    type: "website",
    siteName: "WhereSunny",
    title: VALUE_EN,
    description: DESC_EN,
    url: "/",
    images: [
      {
        url: ogImage("lang=en"),
        width: 1200,
        height: 630,
        alt: VALUE_EN,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: VALUE_EN,
    description: DESC_EN,
    images: [ogImage("lang=en")],
  },
  // Google's search favicon needs a raster icon in a 48 px multiple (it ignores SVG),
  // so the sun ships as .ico plus 48/96/192 PNG; iOS takes the 180 px touch icon
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-48.png", type: "image/png", sizes: "48x48" },
      { url: "/icon-96.png", type: "image/png", sizes: "96x96" },
      { url: "/icon-144.png", type: "image/png", sizes: "144x144" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    shortcut: ["/favicon.ico"],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};
