"use client";

import { useEffect, useRef } from "react";
import { t } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

const AD_CLIENT = "ca-pub-1943227176261432";

/**
 * AdSense display slot (300×250).
 *
 * Renders nothing until Next.js has both an approved unit (NEXT_PUBLIC_ADSENSE_SLOT)
 * and the client id above. That keeps the empty "300 × 250" placeholder off the page
 * before AdSense approval; once the slot id is set in Vercel, the unit comes back
 * exactly where it sits now, with no layout work.
 */
export function AdSlot({ lang }: { lang: Lang }) {
  const slot = (process.env.NEXT_PUBLIC_ADSENSE_SLOT ?? "").trim();
  const pushed = useRef(false);

  useEffect(() => {
    if (!slot || pushed.current) return;
    pushed.current = true;
    try {
      const w = window as unknown as { adsbygoogle?: unknown[] };
      w.adsbygoogle = w.adsbygoogle || [];
      w.adsbygoogle.push({});
    } catch {
      /* ad blocker or script not loaded — nothing to do */
    }
  }, [slot]);

  if (!slot) return null;

  const s = t(lang);
  return (
    <section className="mt-[20px]" aria-label={s.home.ad}>
      <div className="mb-1.5 flex items-center justify-between px-px text-[8.5px] font-[650] uppercase tracking-[0.12em] text-[#9AA6B6]">
        <span>{s.home.ad}</span>
        <span>{s.home.whyAd}</span>
      </div>
      <ins
        className="adsbygoogle mx-auto block w-[300px]"
        style={{ display: "block", width: 300, height: 250 }}
        data-ad-client={AD_CLIENT}
        data-ad-slot={slot}
      />
    </section>
  );
}
