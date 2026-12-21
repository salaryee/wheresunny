import type { ReactNode } from "react";
import type { DeepFaq, DeepTable } from "@/lib/phase2";
import type { Lang } from "@/lib/types";

/**
 * Shared renderers for the Phase 2 SSR deep body (city, compare, guides).
 *
 * Readability defaults (design memo §2): body 15–16 px on a phone and 16–17 px on a
 * PC, labels never below 12 px, `tabular-nums` on every figure column, Korean text
 * kept whole (`word-break: keep-all`) and a 65-character measure on wide screens.
 * Everything here renders on the server — no client state, so it lands in the static
 * HTML a crawler reads.
 */

/** "**text**" -> <strong>text</strong> — the generators mark only the lead phrase */
export function Inline({ text }: { text: string }) {
  const parts = text.split("**");
  if (parts.length === 1) return <>{text}</>;
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <strong key={i} className="font-extrabold text-[#0F1728]">
            {p}
          </strong>
        ) : (
          <span key={i}>{p}</span>
        )
      )}
    </>
  );
}

export function BodyParagraphs({ paragraphs, lang }: { paragraphs: string[]; lang: Lang }) {
  return (
    <>
      {paragraphs.map((p, i) => (
        <p
          key={i}
          className={`m-0 mt-3 max-w-[65ch] text-[15.5px] font-medium leading-[1.75] tracking-[-0.012em] text-[#334155] tnum sm:text-[16.5px] ${
            lang === "ko" ? "[word-break:keep-all]" : ""
          }`}
        >
          <Inline text={p} />
        </p>
      ))}
    </>
  );
}

export function SectionHeading({ children, level = 2 }: { children: ReactNode; level?: 2 | 3 }) {
  const Tag = level === 2 ? "h2" : "h3";
  const size = level === 2 ? "text-[19px] sm:text-[21px]" : "text-[16px] sm:text-[17px]";
  return (
    <Tag className={`m-0 ${size} font-extrabold leading-[1.3] tracking-[-0.04em] text-[#0F1728] [word-break:keep-all]`}>
      {children}
    </Tag>
  );
}

export function TableBlock({ table, lang }: { table: DeepTable; lang: Lang }) {
  const firstLeft = true;
  return (
    <div className="mt-4 max-w-[65ch] sm:max-w-none">
      <div className="rounded-[18px] border border-line bg-white px-3 pb-3 pt-3 shadow-[0_1px_2px_rgba(15,23,40,.04)] sm:px-4 sm:pb-4 sm:pt-4">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left">
            <caption className="mb-2 max-w-[65ch] caption-top text-left text-[12.5px] font-semibold leading-[1.55] text-[#475569] [word-break:keep-all]">
              {table.title ? <span className="block text-[13.5px] font-extrabold text-[#0F1728]">{table.title}</span> : null}
              {table.caption}
            </caption>
            <thead>
              <tr>
                {table.head.map((h, i) => (
                  <th
                    key={i}
                    scope="col"
                    className={`border-b border-line py-2 pr-2 text-[12px] font-extrabold uppercase tracking-[-0.01em] text-[#475569] ${
                      i === 0 ? "text-left" : "text-left"
                    }`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, ri) => (
                <tr key={ri} className="border-b border-line-soft last:border-b-0">
                  {row.map((cell, ci) => (
                    <td
                      key={ci}
                      className={`py-2 pr-2 align-top text-[13.5px] leading-[1.5] tnum sm:text-[14px] ${
                        ci === 0
                          ? "font-bold text-[#0F1728] [word-break:keep-all]"
                          : "font-medium text-[#334155]"
                      } ${firstLeft || ci > 0 ? "" : "text-right"}`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {table.note ? (
          <p className="m-0 mt-2.5 max-w-[65ch] text-[12px] font-medium leading-[1.55] text-[#64748B] [word-break:keep-all]">
            {table.note}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function DatesBlock({ dates, lang }: { dates: { title: string; lines: string[] }; lang: Lang }) {
  return (
    <div className="mt-6 max-w-[65ch] rounded-[14px] border border-line-soft bg-[#F8FAFC] px-3.5 py-3">
      <h3 className="m-0 text-[12.5px] font-extrabold uppercase tracking-[0.02em] text-[#475569]">{dates.title}</h3>
      {dates.lines.map((l, i) => (
        <p
          key={i}
          className={`m-0 mt-1.5 text-[12.5px] font-medium leading-[1.6] text-[#475569] tnum ${lang === "ko" ? "[word-break:keep-all]" : ""}`}
        >
          {l}
        </p>
      ))}
    </div>
  );
}

export function FaqList({
  title,
  faq,
  lang,
  open,
}: {
  title: string;
  faq: DeepFaq[];
  lang: Lang;
  open?: boolean;
}) {
  return (
    <div className="mt-7 max-w-[65ch]">
      <SectionHeading>{title}</SectionHeading>
      <div className="mt-3 overflow-hidden rounded-[16px] border border-line bg-white">
        {faq.map((f, i) => (
          <details
            key={i}
            open={open}
            className="group border-b border-line-soft px-4 last:border-b-0"
          >
            <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 py-3 text-[14px] font-bold leading-[1.5] tracking-[-0.015em] text-[#0F1728] [word-break:keep-all] [&::-webkit-details-marker]:hidden sm:text-[15px]">
              <span className="min-w-0">{f.q}</span>
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="shrink-0 text-[#5A6678] transition-transform group-open:rotate-180"
              >
                <path d="M5.5 9.5 12 16l6.5-6.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </summary>
            <p
              className={`m-0 max-w-[65ch] pb-3.5 text-[14.5px] font-medium leading-[1.75] tracking-[-0.01em] text-[#334155] tnum sm:text-[15.5px] ${
                lang === "ko" ? "[word-break:keep-all]" : ""
              }`}
            >
              {f.a}
            </p>
          </details>
        ))}
      </div>
    </div>
  );
}
