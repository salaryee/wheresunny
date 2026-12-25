import type { Lang } from "@/lib/types";

/**
 * 데이터에서 뽑은 '실질 판단 근거' 1~2문장 — 차트만 보고는 알기 어려운 판단을 짧게 짚어준다.
 *
 * 조건이 맞을 때만 `lib/city-insights.ts` 가 문장을 돌려주고, 문장이 없으면 이 컴포넌트는
 * 아무것도 그리지 않는다. 은은한 연회색 박스 + 얇은 좌측 선, 본문 13px `#334155` ·
 * `keep-all` (360px 모바일에서 단어가 어색하게 끊기지 않게), 마지막 줄에 데이터 기준만 둔다.
 * 모든 글자는 12px 이상 — 360px 화면의 다른 글자와 같은 하한을 지킨다.
 */
export function InsightNote({
  lines,
  lang,
  scope,
  className = "",
}: {
  lines: string[];
  lang: Lang;
  /** 검증 훅 — "city" | "compare" */
  scope: "city" | "compare";
  className?: string;
}) {
  if (!lines.length) return null;
  const ko = lang === "ko";
  return (
    <section
      data-insight-note={scope}
      aria-label={ko ? "데이터로 본 판단 근거" : "What the data says"}
      className={`rounded-control border border-[#EEF1F4] border-l-[3px] border-l-[#CBD5E1] bg-[#F8FAFC] py-[9px] pl-[11px] pr-[12px] ${className}`}
    >
      <div className="flex flex-col gap-[3px]">
        {lines.map((line, i) => (
          <p
            key={i}
            data-insight-line
            className="m-0 text-[13px] font-medium leading-[1.5] tracking-[-0.01em] text-[#334155] [word-break:keep-all] tnum"
          >
            {line}
          </p>
        ))}
      </div>
      <p data-insight-source className="m-0 mt-[5px] text-t12 font-medium leading-[1.3] text-[#94A3B8]">
        {ko ? "10년 평균 데이터 기준" : "10-year historical averages"}
      </p>
    </section>
  );
}
