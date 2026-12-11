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
