import Link from "next/link";
import { CITIES } from "@/lib/data";
import { REGION_LABEL } from "@/lib/data-regions";
import { bestPlan } from "@/lib/best";
import { weekYear } from "@/lib/format";
import { spanShort, v3 } from "@/lib/v3";
import { SiteHeader } from "./SiteHeader";
import type { Lang } from "@/lib/types";

/**
 * The only place all 246 destinations are listed side by side — the quiet
 * "see all places" route under the home board. Every row carries the city's own
 * clearest 2 weeks, so the list is still an answer, not just an index.
 */
export function DestinationList({ lang, from }: { lang: Lang; from: string }) {
  const s = v3(lang);
  const base = lang === "ko" ? "/ko" : "";

  // the same order the home board reads in: Asia → Europe → Americas → Oceania, then Africa
  const ORDER = [
    "east-asia",
    "southeast-asia",
    "south-asia",
    "middle-east",
    "europe",
    "north-america",
    "latin-america",
    "caribbean",
    "oceania",
    "africa",
  ];

  const groups = ORDER.map((region) => ({
    region,
    label: REGION_LABEL[region][lang],
    cities: CITIES.filter((c) => c.region === region).sort((a, b) => (lang === "ko" ? a.ko.localeCompare(b.ko, "ko") : a.en.localeCompare(b.en))),
  })).filter((g) => g.cities.length > 0);

  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-screen px-5 pb-10">
        <SiteHeader lang={lang} />

        <div className="pt-4">
          <h1 className="m-0 text-[26px] font-extrabold leading-[1.18] tracking-[-0.045em] text-[#0F1728]">{s.allTitle}</h1>
          <p className="mb-0 mt-2 text-[13.5px] font-semibold leading-[1.5] tracking-[-0.015em] text-[#475569] [word-break:keep-all]">
            {s.allSub}
          </p>
        </div>

        {groups.map((g) => (
          <section key={g.region} className="mt-7">
            <h2 className="m-0 text-[17px] font-extrabold tracking-[-0.035em] text-[#0F1728]">{g.label}</h2>
            <div className="mt-2 grid grid-cols-2 gap-[6px]">
              {g.cities.map((c) => {
                const plan = bestPlan(c);
                return (
                  <Link
                    key={c.slug}
                    href={`${base}/city/${c.slug}?from=${from}`}
                    className="rounded-[13px] border border-line bg-white px-[11px] py-[10px] no-underline shadow-[0_1px_2px_rgba(15,23,40,.03)]"
                  >
                    <span className="block truncate text-[14.5px] font-bold leading-[1.25] tracking-[-0.025em] text-[#0F1728]">
                      {lang === "ko" ? c.ko : c.en}
                    </span>
                    <span className="mt-[3px] block truncate text-[12px] font-semibold leading-[1.25] text-[#475569] tnum">
                      {spanShort(plan.peak.a, plan.peak.b, lang, weekYear(plan.peak.a))}
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}

        <p className="mb-0 mt-8 text-center text-[12px] font-semibold leading-[1.6] text-[#475569]">{s.sources}</p>
        <div className="mt-2 flex justify-center gap-4 text-[12px] font-semibold text-[#475569]">
          <a href={base ? `${base}/about` : "/about"} className="text-[#475569] no-underline">
            {s.about}
          </a>
          <a href={base ? `${base}/privacy` : "/privacy"} className="text-[#475569] no-underline">
            {s.privacy}
          </a>
        </div>
      </div>
    </div>
  );
}
