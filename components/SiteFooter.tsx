import { v3 } from "@/lib/v3";
import type { Lang } from "@/lib/types";

/**
 * One footer on every screen (home, city, explorer, compare): what the product can
 * and cannot promise, then 소개 · 데이터 · 개인정보.
 *
 * The line above the links used to be a promise ("비 없는 여행 일정을 찾아드려요")
 * that the data does not keep — a 10-year normal cannot rule out a shower in a clear
 * week. It now says what the reader is actually getting: rainy *seasons* are
 * avoidable, individual days are not, and that alone is what decides whether a trip
 * fails. Links stay where they were, directly under it.
 */
export function SiteFooter({ lang, className = "" }: { lang: Lang; className?: string }) {
  const s = v3(lang);
  const base = lang === "ko" ? "/ko" : "";
  return (
    <footer className={`mt-6 text-center ${className}`}>
      <p className="mx-auto m-0 max-w-[340px] text-[12.5px] font-semibold leading-[1.6] tracking-[-0.012em] text-[#475569] [word-break:keep-all] [text-wrap:balance]">
        {s.foot}
      </p>
      <div className="mt-2 flex justify-center gap-3 text-[12px] font-semibold leading-[1.6]">
        <a href={base ? `${base}/about` : "/about"} className="text-[#475569] no-underline underline-offset-2">
          {s.about}
        </a>
        <a href={`${base ? `${base}/about` : "/about"}#data`} className="text-[#475569] no-underline underline-offset-2">
          {s.data}
        </a>
        <a href={base ? `${base}/privacy` : "/privacy"} className="text-[#475569] no-underline underline-offset-2">
          {s.privacy}
        </a>
      </div>
    </footer>
  );
}
