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

/** "8월 3주 ~ 9월 2주 34~37주차" -> "8월 3주 ~ 9월 2주 (34~37주차)"; a single week ("2월 2주") stays as is */
function koWeeks(v: string): string {
  const m = v.match(/^(.*\S)\s+(\d+(?:~\d+)?주차)$/);
  return m ? `${m[1]} (${m[2]})` : v;
}

/** "28°C" + "22°C" -> "28°/22°" (the U+2212 minus on a sub-zero low is kept) */
function tempPair(hi: string, lo: string): string {
  return `${hi.replace(/°C$/, "")}°/${lo.replace(/°C$/, "")}°`;
}

/**
 * The city key-numbers table (8 columns: window, weeks, rainy days, mm, day high,
 * night low, comfort, grade) as one 2-line card per row for phones (<sm):
 *   건기 최장 1 · 8월 3주 ~ 9월 2주 (34~37주차)
 *   비 1.1일 · 8.4mm · 28°/22° · 82점 · ☀️ 아주 맑음
 * The 560 px-wide table only shows from `sm:` up, so a phone has no horizontal
 * scroller at all (measured scrollWidth > clientWidth = 0 on 360/390 px).
 *
 * English is worded to the same two lines: "Rain 1.8 d" is the site's own compact
 * form (WeekShiftCard rows), and "64/100" is the comfort score the selected-week
 * panel calls "Trip comfort 92 / 100". Both lines are `whitespace-nowrap`; across
 * the 52 Tier 1 cities the widest English line (Bora Bora: "Rain 1.7 d · 14.3 mm ·
 * 27°/26° · 77/100 · 🌤️ Mostly clear", 11 px) measures 285 px inside the 294 px card
 * at 360 px, so a line that would not fit shows up in the 0-overflow check instead
 * of silently wrapping to a third line.
 */
function KeyNumberCards({ rows, lang }: { rows: string[][]; lang: Lang }) {
  const ko = lang === "ko";
  return (
    <ul className="m-0 grid list-none grid-cols-1 gap-[6px] p-0 sm:hidden">
      {rows.map((r, i) => {
        const [label, weeks, rain, mm, hi, lo, comfort, grade] = r;
        return (
          <li key={i} className="rounded-[12px] bg-[#F8FAFC] px-[6px] py-[7px]">
            <p
              className={`m-0 whitespace-nowrap font-extrabold leading-[1.35] tracking-[-0.02em] text-[#0F1728] tnum ${
                ko ? "text-[12.5px]" : "text-[11.5px]"
              }`}
            >
              {label} · {ko ? koWeeks(weeks) : weeks}
            </p>
            <p
              className={`m-0 mt-[1px] whitespace-nowrap font-semibold leading-[1.35] tracking-[-0.03em] text-[#475569] tnum ${
                ko ? "text-[11.5px]" : "text-[11px]"
              }`}
            >
              {ko
                ? `비 ${rain} · ${mm}mm · ${tempPair(hi, lo)} · ${comfort} · ${grade}`
                : `Rain ${rain} d · ${mm} mm · ${tempPair(hi, lo)} · ${comfort}/100 · ${grade}`}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

const CMP_A = "#C2721A";
const CMP_B = "#1D6FD0";

/**
 * The compare key-numbers table (3 columns: measure, city A, city B) as one card per
 * row on phones (<sm): the measure as the first line, then the two cities' values with
 * the same amber/blue dots the 52-week chart uses. Short rows sit on the second line;
 * a long value (a stretch, a wet season) wraps inside the card instead of pushing the
 * page sideways, so a 360 px screen has no horizontal scroller at all.
 */
function CompareNumberCards({ head, rows, lang }: { head: string[]; rows: string[][]; lang: Lang }) {
  const [, nameA, nameB] = head;
  const ko = lang === "ko";
  return (
    <ul className="m-0 grid list-none grid-cols-1 gap-[6px] p-0 sm:hidden">
      {rows.map((r, i) => {
        const [label, va, vb] = r;
        return (
          <li key={i} className="rounded-[12px] bg-[#F8FAFC] px-[10px] py-[7px]">
            <p
              className={`m-0 font-extrabold leading-[1.35] tracking-[-0.02em] text-[#0F1728] [word-break:keep-all] ${
                ko ? "text-[12.5px]" : "text-[12px]"
              }`}
            >
              {label}
            </p>
            <p
              className={`m-0 mt-[2px] flex flex-wrap items-baseline gap-x-[10px] gap-y-[1px] font-semibold leading-[1.4] tracking-[-0.02em] text-[#334155] tnum [word-break:keep-all] ${
                ko ? "text-[12px]" : "text-[11.5px]"
              }`}
            >
              <span className="inline-flex min-w-0 items-start gap-[4px]">
                <i aria-hidden="true" className="mt-[6px] h-[6px] w-[6px] shrink-0 rounded-full" style={{ background: CMP_A }} />
                <span className="min-w-0">
                  <b className="font-extrabold text-[#0F1728]">{nameA}</b> {va}
                </span>
              </span>
              <span className="inline-flex min-w-0 items-start gap-[4px]">
                <i aria-hidden="true" className="mt-[6px] h-[6px] w-[6px] shrink-0 rounded-full" style={{ background: CMP_B }} />
                <span className="min-w-0">
                  <b className="font-extrabold text-[#0F1728]">{nameB}</b> {vb}
                </span>
              </span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export function TableBlock({
  table,
  lang,
  mobileCards = false,
  compareCards = false,
}: {
  table: DeepTable;
  lang: Lang;
  /** render the 8-column key-numbers table as 2-line cards below `sm:` (city pages) */
  mobileCards?: boolean;
  /** render the 3-column compare table as cards below `sm:` (compare pages) */
  compareCards?: boolean;
}) {
  const firstLeft = true;
  const cards = mobileCards && table.head.length === 8;
  const cmpCards = compareCards && table.head.length === 3;
  const anyCards = cards || cmpCards;
  return (
    <div className="mt-4 max-w-[65ch] sm:max-w-none">
      <div
        className={`rounded-[18px] border border-line bg-white pb-3 pt-3 shadow-[0_1px_2px_rgba(15,23,40,.04)] sm:px-4 sm:pb-4 sm:pt-4 ${
          anyCards ? "px-2.5" : "px-3"
        }`}
      >
        <p className="m-0 mb-2 max-w-[65ch] text-[12.5px] font-semibold leading-[1.55] text-[#475569] [word-break:keep-all]">
          {table.title ? <span className="block text-[13.5px] font-extrabold text-[#0F1728]">{table.title}</span> : null}
          {table.caption}
        </p>
        {cards ? <KeyNumberCards rows={table.rows} lang={lang} /> : null}
        {cmpCards ? <CompareNumberCards head={table.head} rows={table.rows} lang={lang} /> : null}
        <div className={`overflow-x-auto ${anyCards ? "hidden sm:block" : ""}`}>
          <table className={`w-full border-collapse text-left ${anyCards ? "min-w-[520px]" : "min-w-[560px]"}`}>
            <thead>
              <tr>
                {table.head.map((h, i) => (
                  <th
                    key={i}
                    scope="col"
                    className={`border-b border-line py-2 pr-2 text-left text-[12px] font-extrabold tracking-[-0.01em] text-[#475569] ${
                      anyCards ? "whitespace-nowrap" : "uppercase"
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

/**
 * "데이터와 시점" folded into one summary line at the foot of a deep body (city and
 * compare alike): a tap opens the three method lines. Same markup on both pages.
 */
export function DatesDetails({ dates, lang }: { dates: { title: string; lines: string[] }; lang: Lang }) {
  const ko = lang === "ko";
  return (
    <details className="group mt-6 max-w-[65ch] rounded-[14px] border border-line-soft bg-[#F8FAFC] px-3.5">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 py-[10px] text-[12.5px] font-bold leading-[1.45] tracking-[-0.01em] text-[#475569] [word-break:keep-all] [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          {ko ? `${dates.title} · 2026-01 집계` : `${dates.title} · 2026-01 data`}
        </span>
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
      <div className="border-t border-line-soft pb-3 pt-2">
        {dates.lines.map((l, i) => (
          <p
            key={i}
            className={`m-0 mt-1.5 text-[12.5px] font-medium leading-[1.6] text-[#475569] tnum ${ko ? "[word-break:keep-all]" : ""}`}
          >
            {l}
          </p>
        ))}
      </div>
    </details>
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
