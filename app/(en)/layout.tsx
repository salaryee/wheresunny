import "../globals.css";
import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { UnitProvider } from "@/components/UnitProvider";
import { baseMetadata } from "@/lib/metadata";

export const metadata: Metadata = baseMetadata;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <UnitProvider>{children}</UnitProvider>
        <Analytics />
      </body>
    </html>
  );
}
