import "../globals.css";
import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { UnitProvider } from "@/components/UnitProvider";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import { baseMetadata } from "@/lib/metadata";

export const metadata: Metadata = baseMetadata;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* The two faces that paint the page. With `font-display: swap` a reader whose cache
            is empty lays the text out in the fallback face first, and for `/ko` that face
            wraps the hero headline in three lines where Pretendard needs two — the whole
            page then jumps 32 px (62 px on a phone) when the file arrives (measured CLS
            0.05, poor). A preload puts the request in the HTML itself: the preload scanner
            starts it before the stylesheet is parsed, so the first paint already uses the
            real face. `crossOrigin="anonymous"` is required — a font is always fetched in
            CORS mode, and without it the browser throws the preloaded file away and fetches
            it a second time when the CSS asks for it.
            English pages paint with Inter; Pretendard is only their fallback for a stray
            non-Latin glyph, so it is not worth 2 MB of priority here (the Korean layout
            preloads both — see app/(ko)/ko/layout.tsx). */}
        <link
          rel="preload"
          href="/fonts/inter-latin-var.woff2"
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
