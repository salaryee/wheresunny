import type { Metadata } from "next";

export const SITE_URL = "https://wheresunny.app";

export const baseMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "WhereSunny — find your clearest week to travel",
    template: "%s · WhereSunny",
  },
  description:
    "Weekly weather, not monthly averages. 250 destinations, 52 weeks, 10 years of NASA weather data — find the week when the rain stops and the crowds haven't arrived.",
  openGraph: {
    type: "website",
    siteName: "WhereSunny",
    title: "WhereSunny — find your clearest week to travel",
    description:
      "Weekly weather for 250 destinations. Pick the week the rain stops, before peak season.",
  },
  twitter: { card: "summary_large_image" },
  icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }] },
};
