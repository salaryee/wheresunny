import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import type { Lang } from "@/lib/types";

/**
 * The frame every 안내 page (about · data · privacy) shares.
 *
 * These pages used to sit in a 440 px column (`max-w-screen` is overridden to 440 px
 * in tailwind.config), which read like a phone screenshot on a desktop. They now share
 * one `max-w-4xl` column, the same header and footer as the rest of the site, and one
 * set of type sizes, so the three pages cannot drift apart in width or spacing.
 */
export function DocPage({
  lang,
  title,
  lede,
  meta,
  children,
}: {
  lang: Lang;
  title: string;
  /** one sentence under the title: what this page answers */
  lede?: string;
  /** the effective date or similar, small and quiet */
  meta?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-4xl px-4 pb-14 sm:px-6 lg:px-8">
        <SiteHeader lang={lang} wide segmented />
        <main className="pt-5 sm:pt-7">
          <h1 className="m-0 text-[27px] font-extrabold leading-[1.2] tracking-[-0.04em] text-[#0F1728] [word-break:keep-all] sm:text-[32px]">
            {title}
          </h1>
          {lede ? (
            <p className="m-0 mt-[8px] max-w-[46rem] text-[13.5px] font-semibold leading-[1.6] tracking-[-0.012em] text-[#475569] [word-break:keep-all] sm:text-[14.5px]">
              {lede}
            </p>
          ) : null}
          {meta ? (
            <p className="m-0 mt-[6px] text-[12px] font-semibold leading-[1.5] text-[#64748B] tnum">{meta}</p>
          ) : null}
          <div className="mt-[18px] sm:mt-[22px]">{children}</div>
        </main>
        <SiteFooter lang={lang} note={false} className="mt-10" />
      </div>
    </div>
  );
}

/** a titled block; `id` is the anchor the footer and cross-links use */
export function DocSection({
  id,
  title,
  children,
  className = "",
}: {
  id?: string;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={`mt-7 scroll-mt-20 first:mt-0 ${className}`}>
      <h2 className="m-0 text-[17px] font-extrabold leading-[1.35] tracking-[-0.03em] text-[#0F1728] [word-break:keep-all] sm:text-[18px]">
        {title}
      </h2>
      <div className="mt-[7px] space-y-[9px] text-[13.5px] font-medium leading-[1.7] tracking-[-0.008em] text-[#2A3646] [word-break:keep-all]">
        {children}
      </div>
    </section>
  );
}

/** a paragraph with the page's body type */
export function P({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <p className={`m-0 ${className}`}>{children}</p>;
}

/** a bulleted list that keeps the site's spacing on a phone */
export function UL({ children }: { children: React.ReactNode }) {
  return <ul className="m-0 list-disc space-y-[6px] pl-5 marker:text-[#94A3B8]">{children}</ul>;
}

/** a white card, for a list that would otherwise read as one long paragraph */
export function DocCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-[16px] border border-line bg-white px-4 py-4 shadow-[0_1px_2px_rgba(15,23,40,.04)] sm:px-5 ${className}`}>
      {children}
    </div>
  );
}

/** the numbers a data page opens with: 239 destinations, 52 weeks, 10 years … */
export function StatRow({ items }: { items: { value: string; label: string }[] }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
      {items.map((it) => (
        <div key={it.label} className="rounded-[14px] border border-line bg-white px-3 py-[12px] text-center">
          <b className="block text-[18px] font-extrabold leading-none tracking-[-0.03em] text-[#0F1728] tnum">{it.value}</b>
          <span className="mt-[5px] block text-[11px] font-semibold leading-[1.3] tracking-[-0.01em] text-[#5A6678] [word-break:keep-all]">
            {it.label}
          </span>
        </div>
      ))}
    </div>
  );
}

/** a link out of the site: always a real anchor that opens in a new tab */
export function OutLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-semibold text-sky underline underline-offset-2"
    >
      {children}
    </a>
  );
}

/** a link inside the site, kept to the same weight as OutLink */
export function InLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} className="font-semibold text-sky underline underline-offset-2">
      {children}
    </a>
  );
}
