import type { Metadata } from "next";
import { CITY_COUNT } from "./data";

export const SITE_URL = "https://wheresunny.app";

/* The value line is the title everywhere: people share this site to say "stop
   losing trips to rain", not to hear about weekly normals. */
export const VALUE_EN = "WhereSunny — Don't Let Rain Ruin Your Trip | Weekly Travel Weather";
export const VALUE_KO = `WhereSunny — 비 때문에 여행 망치기 싫다면 | ${CITY_COUNT}개 여행지 주간 날씨`;

export const DESC_EN = `Weekly weather for ${CITY_COUNT} destinations. Pick the week the rain stops — before the peak-season crowds and prices arrive.`;
export const DESC_KO = `월 평균이 아니라 주 단위 날씨. ${CITY_COUNT}개 여행지에서 비가 그치고 성수기 인파가 오기 전, 딱 그 주간을 찾아보세요.`;

/* KakaoTalk, X and Telegram keep a share card under the URL it was scraped from,
   for days, so a card that changed on the server still shows the picture those
   scrapers first saw. The query is the only cache key they honour: bump OG_V
   whenever the card itself changes. v=3 is the card that dropped the 100-point
   weather-fit score for rainy days, millimetres and the grade. v=4 is the one that
   says `10월 3주 · 주당 비 3일 · 31°/24°C`, shrinks a long city name to one line and
   gives a dry-but-cold week the winter pill. v=5 says `비 없는 주간으로` on the Korean
   home card. v=6 prints `주당 비 거의 없음` on a dry week instead of `주당 비 1일 미만`. */
export const OG_V = "6";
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
  verification: {
    other: {
      "naver-site-verification": "e5c0714a122f608a656349f695e088e9e38dd06b",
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
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    shortcut: ["/favicon.ico"],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};
