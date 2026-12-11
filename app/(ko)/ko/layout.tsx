import "../../globals.css";
import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { UnitProvider } from "@/components/UnitProvider";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import { baseMetadata, DESC_KO, VALUE_KO, ogImage } from "@/lib/metadata";

export const metadata: Metadata = {
  ...baseMetadata,
  title: {
    default: VALUE_KO,
    template: "%s · WhereSunny",
  },
  description: DESC_KO,
  openGraph: {
    ...baseMetadata.openGraph,
    title: VALUE_KO,
    description: DESC_KO,
    url: "/ko",
    locale: "ko_KR",
    images: [
      {
        url: ogImage("lang=ko"),
        width: 1200,
        height: 630,
        alt: VALUE_KO,
      },
    ],
  },
  twitter: {
    ...baseMetadata.twitter,
    title: VALUE_KO,
    description: DESC_KO,
    images: [ogImage("lang=ko")],
  },
};

export default function KoLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        {/* AdSense site ownership: plain async script in the initial HTML head so the
            verification crawler reads it without running JS. */}
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1943227176261432"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        <UnitProvider>{children}</UnitProvider>
        <Analytics />
        <GoogleAnalytics />
      </body>
    </html>
  );
}
