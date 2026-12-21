import type { Metadata } from "next";
import { GuidesHub } from "@/components/GuidesHub";
import { ogImage } from "@/lib/metadata";

/** /ko/guides — 가이드 허브 (사이트맵 1 URL) */
export const revalidate = 86400;

const TITLE = "여행 날씨 가이드 12편 — 우기·어깨철·2027 연휴 주간";
const DESC =
  "WhereSunny 도시 페이지와 같은 52주 격자로 쓴 가이드 12편. 우기와 건기, 월별 비교, 2027년 한국 연휴 주간, 그리고 이 사이트 숫자 읽는 법을 주 단위로 정리했어요.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: {
    canonical: "/ko/guides",
    languages: { en: "/guides", ko: "/ko/guides", "x-default": "/guides" },
  },
  openGraph: {
    title: TITLE,
    description: DESC,
    url: "/ko/guides",
    images: [{ url: ogImage("lang=ko"), width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: [ogImage("lang=ko")] },
};

export default function Page() {
  return <GuidesHub lang="ko" />;
}
