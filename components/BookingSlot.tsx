import type { Lang } from "@/lib/types";
import { AFFILIATE_ENABLED, PARTNERS, affiliateDisclosure, bookingChecklist } from "@/lib/affiliate";

/**
 * The "Before you book" box under the city FAQ — Phase 2 (2026-12-21).
 *
 * While the site is in its AdSense re-review window the box is a plain, non-linked
 * checklist: four lines of advice, no `<a>`, no iframe, no script and no tracking
 * pixel in the HTML (the design memo's "affiliate OFF" build). The slot exists now so
 * the layout is settled; the partner buttons and the disclosure line only appear when
 * `AFFILIATE_ENABLED` (`lib/affiliate.ts`, env `NEXT_PUBLIC_AFFILIATE_ENABLED=true`)
 * is turned on after AdSense approval.
 *
 * Rendered on the server — it reads no client state and every reader gets the same
 * HTML, so it stays in the static page.
 */
export function BookingSlot({ lang }: { lang: Lang }) {
  const ko = lang === "ko";
  const title = ko ? "예약 전 체크리스트" : "Before you book";
  const checklist = bookingChecklist(lang);
  // Only partners that actually have a URL are ever printed, and only while ON.
  const partners = AFFILIATE_ENABLED ? PARTNERS.filter((p) => p.url) : [];

  return (
    <section
      aria-labelledby="booking-slot"
      className="mt-4 rounded-[16px] border border-line bg-white px-4 py-4 shadow-[0_1px_2px_rgba(15,23,40,.04)] sm:px-5"
    >
      <h2
        id="booking-slot"
        className="m-0 text-[15px] font-extrabold leading-[1.3] tracking-[-0.03em] text-[#0F1728] [word-break:keep-all] sm:text-[16px]"
      >
        {title}
      </h2>
      {AFFILIATE_ENABLED ? (
        <p className="m-0 mt-2 max-w-[65ch] text-[12px] font-medium leading-[1.55] tracking-[-0.005em] text-[#64748B] [word-break:keep-all]">
          {affiliateDisclosure(lang)}
        </p>
      ) : null}
      <ul className="m-0 mt-2.5 grid list-none grid-cols-1 gap-1.5 p-0">
        {checklist.map((line) => (
          <li
            key={line}
            className="flex items-start gap-2 text-[15px] font-medium leading-[1.55] tracking-[-0.01em] text-[#334155] [word-break:keep-all] sm:text-[16px]"
          >
            <span aria-hidden="true" className="mt-[1px] shrink-0 text-[#64748B] tnum">
              ☐
            </span>
            <span className="min-w-0 max-w-[65ch]">{line}</span>
          </li>
        ))}
      </ul>
      {AFFILIATE_ENABLED && partners.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {partners.map((p) => (
            <a
              key={p.id}
              href={p.url}
              target="_blank"
              rel="sponsored noopener noreferrer"
              className="inline-flex h-[38px] items-center rounded-full bg-[#0F1728] px-4 text-[13px] font-bold tracking-[-0.01em] text-white no-underline"
            >
              {p.label[lang]}
            </a>
          ))}
        </div>
      ) : null}
    </section>
  );
}
