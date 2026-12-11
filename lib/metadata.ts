import type { Metadata } from "next";
import { CITY_COUNT } from "./data";

export const SITE_URL = "https://wheresunny.app";

export const baseMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "WhereSunny — find your clearest week to travel",
    template: "%s · WhereSunny",
  },
  description:
    `Weekly weather, not monthly averages. ${CITY_COUNT} destinations, 52 weeks, WMO climate normals with 10 years of NASA data — find the week when the rain stops and the crowds haven't arrived.`,
  openGraph: {
    type: "website",
    siteName: "WhereSunny",
    title: "WhereSunny — find your clearest week to travel",
    description:
      `Weekly weather for ${CITY_COUNT} destinations. Pick the week the rain stops, before peak season.`,
    url: "/",
    images: [
      {
        url: "/api/og?lang=en",
        width: 1200,
        height: 630,
        alt: "WhereSunny — find your clearest week to travel",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "WhereSunny — find your clearest week to travel",
    description:
      `Weekly weather for ${CITY_COUNT} destinations. Pick the week the rain stops, before peak season.`,
    images: ["/api/og?lang=en"],
  },
  icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }] },
};
