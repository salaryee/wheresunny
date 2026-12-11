import type { Metadata } from "next";
import { CITY_COUNT } from "./data";

export const SITE_URL = "https://wheresunny.app";

/* The value line is the title everywhere: people share this site to say "stop
   losing trips to rain", not to hear about weekly normals. */
export const VALUE_EN = "WhereSunny — Don't let rain ruin your trip";
export const VALUE_KO = "WhereSunny — 비 때문에 여행 망치기 싫다면";

export const DESC_EN = `Weekly weather for ${CITY_COUNT} destinations. Pick the week the rain stops — before the peak-season crowds and prices arrive.`;
export const DESC_KO = `월 평균이 아니라 주 단위 날씨. ${CITY_COUNT}개 여행지에서 비가 그치고 성수기 인파가 오기 전, 딱 그 주간을 찾아보세요.`;

export const baseMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: VALUE_EN,
    template: "%s · WhereSunny",
  },
  description: DESC_EN,
  openGraph: {
    type: "website",
    siteName: "WhereSunny",
    title: VALUE_EN,
    description: DESC_EN,
    url: "/",
    images: [
      {
        url: "/api/og?lang=en",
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
    images: ["/api/og?lang=en"],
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
