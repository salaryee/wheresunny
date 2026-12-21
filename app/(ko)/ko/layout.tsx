import "../../globals.css";
import "./ko-fonts.css";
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
        {/* Both faces paint Korean pages: Inter carries the Latin and the digits, Pretendard
            the Korean — and Pretendard is the one the hero headline is measured in. With
            `font-display: swap` a reader whose cache is empty lays the headline out in the
            fallback face first, which wraps it in three lines where Pretendard needs two:
            when the file arrives the whole page jumps 32 px (measured CLS 0.05 on a phone,
            `h1` 95 px → 63 px). The preload puts both requests in the HTML, so the preload
            scanner starts them before the stylesheet is parsed and the first paint already
            uses the real face. `crossOrigin="anonymous"` is required — a font is always
            fetched in CORS mode, and without it the browser throws the preloaded file away
            and fetches it again when the CSS asks for it. */}
        <link
          rel="preload"
          href="/fonts/inter-latin-var.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/PretendardVariable.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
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
