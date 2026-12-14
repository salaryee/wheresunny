import type { Metadata } from "next";
import { CITY_COUNT } from "@/lib/data";
import { DocCard, DocPage, DocSection, InLink, OutLink, P, UL } from "@/components/DocPage";
import credits from "@/data/og-credits.json";

type Photo = { slug: string; en: string; ko: string; artist: string; license: string; licenseUrl: string; source: string };

/** 저작자·라이선스별로 묶어 239장을 200줄 안쪽 목록으로 보여줍니다 */
function photoGroups(lang: "en" | "ko") {
  const map = new Map<string, { artist: string; license: string; licenseUrl: string; items: { name: string; source: string }[] }>();
  for (const p of credits.photos as Photo[]) {
    if (!p.license || p.license === "CC0" || p.license === "Public domain") continue;
    const key = `${p.artist}|${p.license}`;
    const g = map.get(key) ?? { artist: p.artist || "Wikimedia Commons", license: p.license, licenseUrl: p.licenseUrl, items: [] };
    g.items.push({ name: lang === "ko" ? p.ko : p.en, source: p.source });
    map.set(key, g);
  }
  return [...map.values()].sort((a, b) => a.artist.localeCompare(b.artist));
}

export const metadata: Metadata = {
  title: "WhereSunny 소개",
  description:
    `월평균이 아니라 52주로 여행 시기를 고르는 이유, ${CITY_COUNT}개 여행지 가이드가 알려줄 수 있는 것과 없는 것, 사진 출처와 문의처를 정리했습니다.`,
  alternates: { canonical: "/ko/about", languages: { en: "/about", ko: "/ko/about", "x-default": "/about" } },
};

export default function AboutKo() {
  const groups = photoGroups("ko");
  return (
    <DocPage
      lang="ko"
      title="10월 평균 말고, 비가 그치는 그 주"
      lede="보통 날씨 사이트는 “10월 평균 21도”라고 알려줘요. 그런데 10월 1주차와 4주차는 완전히 다른 여행이 되는 곳이 많아요. WhereSunny는 1년을 52주로 쪼개서, 비가 그치고 성수기 인파가 오기 전 딱 그 주를 골라드려요."
    >
      <DocSection id="why" title="왜 만들었나">
        <P>
          여행 날씨를 찾는 대부분의 페이지는 다른 질문에 답해요. “1월의 발리는 어때?”는 월평균이고, 그 평균은 여행을
          좌우하는 것을 가려요. 내가 예약한 그 7일이 비 오는 주인지 아닌지가 빠져 있죠. 우기 해안은 같은 달 안에서도 주당
          비 오는 날이 다섯 번에서 0으로 바뀌고, 맑은 구간은 해마다 몇 주씩 밀려요.
        </P>
        <P>
          그래서 사이트를 반대로 만들었어요. 여행지마다 실제 달력의 52주를 그리고, 각 주는 10년 평균으로 채웠어요. 화면이
          묻는 질문은 여행자가 실제로 가진 두 가지예요. <b>언제 가야 하나</b>(도시를 고르면 가장 맑은 주)와{" "}
          <b>내가 갈 수 있는 달에는 어디가 좋나</b>(월별 역탐색). 무료이고 회원가입이 없으며, WMO·NASA와 무관한 독립
          프로젝트예요.
        </P>
      </DocSection>

      <DocSection id="features" title="무엇을 할 수 있나">
        <DocCard>
          <UL>
            <li>
              <b>{CITY_COUNT}개 여행지를 검색</b>하면 그 달 가장 맑은 주로 바로 가요.
            </li>
            <li>
              <b>1년을 한눈에</b> — 52주 격자, 가장 맑은 2주, 피해야 할 우기, 성수기 직전의 한산한 대안 주를 보여줘요.
            </li>
            <li>
              <b>장소가 아니라 달에서 시작</b> — 월별 역탐색은 연중 건조한 사막이 아니라, <i>그달에</i> 맑아지는 곳을
              순위로 보여줘요.
            </li>
            <li>
              <b>두 도시를 같은 주로 비교</b> — 비 오는 날, 기온, 쾌적도를 같은 7일 기준으로 나란히 봐요.
            </li>
            <li>
              <b>성수기까지 확인</b> — 나라별 방문객 지수로 그 주가 성수기·보통·비수기인지 알려줘요.
            </li>
          </UL>
        </DocCard>
      </DocSection>

      <DocSection id="how" title="숫자는 어떻게 만드나">
        <P>
          비 오는 날 수는 WMO 1991–2020 기후평년값(일강수 1mm 이상 일수, 각국 기상청 제출·NOAA NCEI 배포)을 따르고,
          주별 흐름·기온·습도는 NASA POWER 2016–2025년 일별 자료를 주 단위로 평균한 값이에요. 비가 얼마나 자주 오는지와
          얼마나 많이 오는지, 두 축으로 네 등급을 정하고, 0~100 여행 쾌적도 점수로 주의 순위를 매겨요. 계산 방식과 기준값,
          갱신 주기는 <InLink href="/ko/data">데이터 페이지</InLink>에 모두 적어 두었어요.
        </P>
      </DocSection>

      <DocSection id="limits" title="약속할 수 있는 것과 없는 것">
        <P>
          WhereSunny는 <b>과거 확률 가이드이고 예보가 아니에요</b>. “☀️ 아주 맑음”인 주에도 비가 올 수 있어요. 사이트가
          알려주는 것은 1년 중 비를 맞을 확률이 가장 낮은 주이지, 여행이 비를 피한다는 보장이 아니에요. NASA 격자는 약
          55 × 69km로 거칠고 평년 관측소도 도시에서 몇 킬로미터 떨어져 있어 해안과 내륙의 미세 기후는 구분하지 못해요.
          가격도 모델에 없어요. 성수기 지수는 도착객 수라 항공권 요금과는 다르게 움직여요.
        </P>
      </DocSection>

      <DocSection id="photos" title="사진">
        <P>
          여행지 카드와 공유 이미지의 사진은 모두 <OutLink href="https://commons.wikimedia.org/">위키미디어 공용</OutLink>에서
          가져와 1200×630으로 자르고 줄인 것이에요. 덧그리거나 합성하지 않았어요. CC BY·CC BY-SA 사진은 저작자 표시가
          필요해서 아래에 저작자·라이선스·원본 파일 링크를 적었고, CC0·퍼블릭 도메인 사진은 표기가 필요 없어 목록에서
          뺐어요.
        </P>
        <ul className="columns-1 gap-x-8 text-[11.5px] font-medium leading-[1.55] text-[#475569] sm:columns-2">
          {groups.map((g) => (
            <li key={`${g.artist}-${g.license}`} className="mb-1 break-inside-avoid">
              <span className="font-semibold text-ink2">{g.artist}</span>
              {" — "}
              {g.items.map((it, i) => (
                <span key={it.source}>
                  {i > 0 ? ", " : ""}
                  <OutLink href={it.source}>{it.name}</OutLink>
                </span>
              ))}
              {" · "}
              {g.licenseUrl ? <OutLink href={g.licenseUrl}>{g.license}</OutLink> : g.license}
            </li>
          ))}
        </ul>
      </DocSection>

      <DocSection id="contact" title="문의">
        <P>
          서비스, 데이터 정정, 제휴 문의는{" "}
          <a href="mailto:wheresunnyapp@gmail.com" className="font-semibold text-sky underline underline-offset-2">
            wheresunnyapp@gmail.com
          </a>
          으로 보내주세요. 보통 2~3일 안에 답변드려요.
        </P>
        <P className="text-[12.5px] font-semibold leading-[1.7] text-[#475569]">
          자료: WMO 기후평년값 1991–2020(<OutLink href="https://www.ncei.noaa.gov/products/wmo-climate-normals">NOAA NCEI</OutLink> 배포) +
          NASA POWER(퍼블릭 도메인) + Nager.Date 공휴일. 출처 표기는 WMO 통합데이터정책(2021)을 따라요.
        </P>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] font-semibold">
          <InLink href="/ko/data">데이터와 출처</InLink>
          <InLink href="/ko/privacy">개인정보 처리방침</InLink>
          <InLink href="/about">English →</InLink>
        </div>
      </DocSection>
    </DocPage>
  );
}
