"use client";

/**
 * 12px 미니 날씨 아이콘 — OS 이모지(☀️·🌤️·⛅·🌧️)는 기기마다 그림이 달라서,
 * 12px 인라인 SVG로 같은 실루엣을 그린다. 국기 옆에 놓여도 어수선하지 않게 색을
 * 절제했다(앰버 해 · 흰 구름 + 슬레이트 선 · 비는 파란 획 3개). tone은
 * lib/comfort.ts의 4등급.
 *
 * v10 (2026-12-24): components/HolidayCard.tsx 안에서 꺼내 연휴 상세·도시
 * 상세의 순위 행도 같은 아이콘을 쓴다.
 */
const CLOUD =
  "M3.4 9.6c-.9 0-1.6-.7-1.6-1.5 0-.8.6-1.4 1.4-1.5C3.5 5.5 4.6 4.6 6 4.6c1.3 0 2.4.8 2.7 2 .2-.1.5-.1.7-.1 1 0 1.8.8 1.8 1.7 0 .9-.7 1.4-1.6 1.4z";

export function ToneMiniIcon({
  tone,
  size = 12,
  ...rest
}: {
  tone: "ideal" | "clear" | "mixed" | "wet";
  size?: number;
  "data-tone"?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
      focusable="false"
      data-tone={rest["data-tone"]}
      className="shrink-0"
      style={{ display: "block" }}
    >
      {tone === "ideal" ? (
        <>
          <circle cx="6" cy="6" r="2.4" fill="#F59E0B" />
          <g stroke="#D97706" strokeWidth="1.1" strokeLinecap="round">
            <path d="M6 1.1v1.2M6 9.7v1.2M1.1 6h1.2M9.7 6h1.2" />
            <path d="M2.5 2.5l.9.9M8.6 8.6l.9.9M9.5 2.5l-.9.9M3.4 8.6l-.9.9" />
          </g>
        </>
      ) : null}
      {tone === "clear" ? (
        <>
          <circle cx="8.3" cy="3.9" r="1.8" fill="#F59E0B" />
          <path d="M8.3 1v.7M11 3.9h-.7M10.2 2l-.5.5" stroke="#D97706" strokeWidth="1" strokeLinecap="round" />
          <g transform="translate(-0.6 0.9) scale(0.92)">
            <path d={CLOUD} fill="#FFFFFF" stroke="#64748B" strokeWidth="1.1" strokeLinejoin="round" />
          </g>
        </>
      ) : null}
      {tone === "mixed" ? (
        <g transform="translate(0 0.4)">
          <path d={CLOUD} fill="#E2E8F0" stroke="#64748B" strokeWidth="1.05" strokeLinejoin="round" />
        </g>
      ) : null}
      {tone === "wet" ? (
        <>
          <g transform="translate(0 -0.5) scale(1 0.86)">
            <path d={CLOUD} fill="#CBD5E1" stroke="#475569" strokeWidth="1.1" strokeLinejoin="round" />
          </g>
          <g stroke="#3B82F6" strokeWidth="1.1" strokeLinecap="round">
            <path d="M4.2 9.4l-.4 1.4M6.3 9.4l-.4 1.4M8.4 9.4l-.4 1.4" />
          </g>
        </>
      ) : null}
    </svg>
  );
}
