import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CityScreen } from "@/components/CityScreen";
import { getCity } from "@/lib/data";
import { cityWeekSeo } from "@/lib/seo";
import { ogImage } from "@/lib/metadata";

/**
 * 한 도시의 한 주간: `/ko/city/bangkok/w/20`.
 *
 * 주간을 쿼리가 아니라 경로로 두는 이유는 캐시예요. 쿼리는 페이지를 동적으로
 * 만들어 Vercel이 매 요청을 렌더하고 아무것도 캐시하지 않습니다. 주간은 그 자체로
 * 공유되는 화면이기도 하고요. 이미 공유된 `?w=20` 링크는 미들웨어가 이 경로로
 * rewrite하므로 주소는 그대로 동작합니다.
 *
 * 미리 만들어 두지 않습니다(빈 generateStaticParams는 의도한 것). 처음 열린
 * 도시-주간을 그때 만들고 ISR 캐시가 들고 있으면, 그 뒤로는 CDN이 모두에게
 * 서빙해요. 10년 평균 기후값은 바뀌지 않으니까요.
 */
export const revalidate = 604800;

export function generateStaticParams() {
  return [] as { slug: string; week: string }[];
}

/** `w20`, `20` 모두 같은 주간을 가리켜요 */
function weekParam(raw: string): number {
  const digits = /^w?(\d{1,2})$/i.exec(raw);
  if (!digits) return 0;
  const n = Number(digits[1]);
  return n >= 1 && n <= 52 ? n : 0;
}

export function generateMetadata({ params }: { params: { slug: string; week: string } }): Metadata {
  const city = getCity(params.slug);
  if (!city) return { title: "여행지를 찾을 수 없어요" };
  const w = weekParam(params.week);
  if (!w) return { title: "여행지를 찾을 수 없어요" };

  const { title, description } = cityWeekSeo(city, w, "ko");
  return {
    title,
    description,
    // 주간 페이지 24,856개 전부(GSC에 노출된 dubai/w/50·perth/w/50 포함)는
    // `noindex, follow`예요. 개요 페이지의 얇은 중복이라 크롤 예산만 써요.
    // canonical은 주간 페이지 자기 주소 그대로 두어요.
    robots: { index: false, follow: true },
    alternates: {
      canonical: `/ko/city/${city.slug}/w/${w}`,
      languages: { en: `/city/${city.slug}/w/${w}`, ko: `/ko/city/${city.slug}/w/${w}`, "x-default": `/city/${city.slug}/w/${w}` },
    },
    openGraph: {
      title,
      description,
      url: `/ko/city/${city.slug}/w/${w}`,
      images: [{ url: ogImage(`city=${city.slug}&w=w${w}&lang=ko`), width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}

export default function Page({ params }: { params: { slug: string; week: string } }) {
  const city = getCity(params.slug);
  if (!city) notFound();
  const w = weekParam(params.week);
  if (!w) notFound();

  return <CityScreen city={city} lang="ko" week={w} />;
}
