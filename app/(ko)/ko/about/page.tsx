import type { Metadata } from "next";
import { CITY_COUNT, EXCLUDED_CITIES, REGIONAL_CITIES, STATION_CITIES } from "@/lib/data";
import { SiteHeader } from "@/components/SiteHeader";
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
    `WMO 1991–2020 기후평년값과 NASA POWER 10년 일자료로 ${CITY_COUNT}개 여행지의 52주 비 오는 날을 만드는 방법, 사진 출처, 수집하지 않는 정보와 문의처.`,
  alternates: { canonical: "/ko/about", languages: { en: "/about", ko: "/ko/about" } },
};

export default function AboutKo() {
  const groups = photoGroups("ko");
  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-screen px-5 pb-14">
        <SiteHeader lang="ko" />

        <h1 className="mt-4 text-[28px] font-[770] leading-[1.16] tracking-[-0.038em]">
          10월 평균 말고,
          <br />
          비가 그치는 그 주
        </h1>
        <p className="mt-3 text-[13.5px] leading-[1.65] text-ink2">
          보통 날씨 사이트는 “10월 평균 21도”라고 알려줍니다. 그런데 10월 1주차와 4주차는 완전히 다른 여행이 되는 곳이
          많아요. WhereSunny는 1년을 52주로 쪼개서, 비가 그치고 성수기 인파가 오기 전 딱 그 주간을 골라드려요.
        </p>

        <h2 id="data" className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">
          데이터와 계산 방식
        </h2>
        <ul className="mt-2 space-y-2 pl-4 text-[13px] leading-[1.65] text-ink2">
          <li>
            <b>비 오는 날의 기준 — WMO 1991–2020 기후평년값:</b> 각국 기상청이 WMO에 제출하고 NOAA NCEI가 배포하는
            “일강수 1mm 이상 일수”를 씁니다. 도쿄 102.5일, 서울 79.7일처럼 국가 공표값과 같은 값이에요. {CITY_COUNT}곳 중{" "}
            {STATION_CITIES}곳은 150km 이내 관측소의 평년값을 그대로 쓰고, 관측소가 멀거나 원본 값이 이상한{" "}
            {REGIONAL_CITIES}곳은 같은 권역·같은 달 관측소들의 보정계수를 NASA에 적용해 비 오는 날 수를 맞춥니다.
          </li>
          <li>
            <b>비의 양 — 같은 관측소의 WMO 강수량 평년값(PRCP):</b> 그 달 강수량 합계를 그 달 일수로 나눠 주에
            합산하고, 비 오는 날 수와 똑같이 3주 스무딩해요. 두 값이 같은 관측소·같은 기간에서 나오므로 서로 다른
            기후를 가리키는 일이 없어요. 관측소가 먼 {REGIONAL_CITIES}곳은 두 축 모두 같은 권역·같은 달 보정을 씁니다 — 뭄바이가
            사막 관측소의 연 250mm로 남지 않도록요.
          </li>
          <li>
            <b>주간 흐름·기온·습도 — NASA POWER:</b> 최고기온·최저기온·강수량·상대습도 일별 값을 2016~2025년
            10년치, {CITY_COUNT}개 여행지에 대해 받아 씁니다. NASA는 비 오는 날을 평균 39% 과다 계산해서(마닐라 2.4배,
            방콕 1.8배), 월별 “비 오는 날 수”만 평년값에 맞추고 주별 흐름과 요일별 패턴은 NASA 일자료를 그대로
            살립니다. 그래서 52주 안에서 어느 주가 더 맑은지는 NASA가, 한 달에 비가 며칠 오는지는 기상청 평년값이
            결정해요.
          </li>
          <li>
            <b>제외한 도시 — {EXCLUDED_CITIES.length}곳:</b> 관측소가 수백 km 떨어진 곳(쿠스코는 칠레 사막, 갈라파고스는
            에콰도르 안데스 고지)은 권역 보정으로도 실제 우기를 맑게 보여주게 됩니다. 위키백과 기후표(지상 관측
            1991–2020)와 12개월 강수량을 맞춰 보고, 실제 가장 비가 많은 3개월을 “대체로 맑음”으로 표시하는{" "}
            {EXCLUDED_CITIES.length}곳({EXCLUDED_CITIES.map((c) => c.ko).join(" · ")})은 목록에서 빼고 설명을 남겼습니다.
            다낭·발리·뭄바이처럼 보정이 잘 맞는 곳은 그대로 둡니다.
          </li>
          <li>
            <b>주 정의:</b> 1주차 = 1월 1~7일, 52주차 = 12월 24~31일. 각 주간 값은 10년 × 7일, 약 70일의 평균이에요.
          </li>
          <li>
            <b>비 오는 날:</b> 그 달 비 오는 날(1mm 이상)의 비율을 WMO 평년값에 맞춘 뒤 × 7 — “7일 중 며칠이
            비로 날아갈지”. 화면에서는 소수점 대신 “7일 중 하루 정도”처럼 일상 말로 보여드려요.
          </li>
          <li>
            <b>4등급은 하늘 기준이에요 — 비 오는 날 수와 강수량, 두 축:</b> ☀️ 아주 맑음은 비 오는 날 1.5일 이하이면서
            주 강수량 25mm 이하, 🌤️ 대체로 맑음은 2.5일 이하이면서 50mm 이하예요. 🌧️ 비 잦음은 거의 매일(4.5일 이상)
            이거나 며칠 오더라도 많이 오는 주(2일 이상이면서 일수×mm가 90 이상), 그 밖은 ⛅ 맑다 흐렸다. 최고기온이
            36도 이상이거나 5도 미만인 주는 ☀️ 대신 🌤️로 낮춰, 극한 날씨를 가장 맑은 하늘로 팔지 않아요.
          </li>
          <li>
            <b>3주 스무딩:</b> 각 주의 강수·기온·습도를 앞뒤 주와 0.25 · 0.50 · 0.25로 섞어요(연말은 새해 첫 주와
            이어짐). 2016~2025년으로 확인했을 때 검증한 246개 도시 중 225곳에서 스무딩 전 10년 평균보다 다음 해를 더 잘
            맞혔습니다.
          </li>
          <li>
            <b>가장 맑은 2주:</b> 두 주의 등급이 가장 높은 2주 창을 먼저 고르고, 등급이 같으면 비가 더 적고 기온·습도가
            더 편한 쪽을 골라요. 그래서 화면 위의 “가장 맑은 2주”는 아래 52주 격자의 색과 어긋나지 않습니다.
          </li>
          <li>
            <b>성수기·비수기:</b> 국가별 월 방문객 지수(TourismAPI, 100 = 평균적인 달). 110 이상이면 성수기, 90
            이하면 비수기예요. 항공권 값이 아니라 입국자 수 기준이라 요금과는 다르게 움직일 수 있고, 자료가 없는
            국가는 표시하지 않아요.
          </li>
          <li>
            <b>많이 가는 여행지:</b> 홈의 인기 목록은 대표 휴양·관광지 240곳을 미리 골라 둔 짧은 명단이고, 각 탭에
            최대 10곳을 순위 번호와 함께 보여드려요. 순서는
            얼마나 널리 알려진 곳인지가 먼저고, 그 달의 방문객 지수를 ±0.15만큼 더하고 빼요. 그래서 비수기인
            파리가 성수기인 비슷한 도시보다 아래로 내려갈 수는 있어도, 잘 모르는 곳이 유명한 곳 위로 올라오지는
            않아요. 방문객 지수가 없는 나라는 계절 표시 없이 “인기 여행지”로만 보여줍니다.
          </li>
          <li>
            <b>어깨 시즌:</b> 그 도시의 건기(비 오는 날 2일 이하 주간) 앞뒤 3주예요. 성수기 한복판이 아니라 맑아지기
            시작하는 시기라, 사람이 덜 붐비는 대안 주간을 고를 때 씁니다.
          </li>
          <li>
            <b>한계:</b> NASA POWER는 약 55×69km 격자라 가까운 휴양지끼리 같은 격자에 들어갈 수 있고, 평년값 관측소도
            보통 도시에서 수 km 떨어져 있어요. 그래서 해안과 내륙, 산지의 아주 좁은 미기후까지는 반영되지 않습니다.
            섬(발리·롬복·푸꾸옥 등)은 바다 건너 관측소를 쓰는 경우가 있어 같은 기후대의 육지보다 오차가 큽니다.
          </li>
        </ul>

        <h2 id="photos" className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">
          사진
        </h2>
        <p className="mt-2 text-[13px] leading-[1.65] text-ink2">
          여행지 카드와 공유 이미지의 사진은 모두{" "}
          <a
            href="https://commons.wikimedia.org/"
            className="text-sky underline underline-offset-2"
            rel="noopener"
          >
            위키미디어 공용
          </a>
          에서 가져와 1200×630으로 자르고 줄인 것이에요. 덧그리거나 합성하지 않았어요. CC BY·CC BY-SA 사진은 저작자
          표시가 필요해서 아래에 저작자·라이선스·원본 파일 링크를 적었고, CC0·퍼블릭 도메인 사진은 표기가 필요 없어
          목록에서 뺐어요.
        </p>
        <ul className="mt-3 columns-1 gap-x-8 text-[11.5px] leading-[1.55] text-[#475569] sm:columns-2">
          {groups.map((g) => (
            <li key={`${g.artist}-${g.license}`} className="mb-1 break-inside-avoid">
              <span className="font-semibold text-ink2">{g.artist}</span>
              {" — "}
              {g.items.map((it, i) => (
                <span key={it.source}>
                  {i > 0 ? ", " : ""}
                  <a href={it.source} className="text-sky underline underline-offset-2" rel="noopener">
                    {it.name}
                  </a>
                </span>
              ))}
              {" · "}
              {g.licenseUrl ? (
                <a href={g.licenseUrl} className="text-sky underline underline-offset-2" rel="noopener">
                  {g.license}
                </a>
              ) : (
                g.license
              )}
            </li>
          ))}
        </ul>

        <h2 id="privacy" className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">
          개인정보
        </h2>
        <p className="mt-2 text-[13px] leading-[1.65] text-ink2">
          회원가입도, 쿠키도, 분석 프로필도 없습니다. 저장하는 설정은 °C/°F와 출발지 하나뿐이고, 그것도 브라우저 로컬
          저장소에만 남습니다. 광고가 표시될 경우에는 광고임을 분명히 알립니다.
        </p>

        <h2 id="contact" className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">
          문의
        </h2>
        <p className="mt-2 text-[13px] leading-[1.65] text-ink2">
          서비스 이용, 데이터 오류 제보, 제휴 문의는{" "}
          <a href="mailto:todayoung2022@gmail.com" className="font-semibold text-sky underline underline-offset-2">
            todayoung2022@gmail.com
          </a>
          으로 보내주세요. 보통 2~3일 안에 답변드려요.
        </p>

        <p className="mt-8 text-[12.5px] font-semibold leading-[1.7] text-[#475569]">
          데이터: WMO 기후평년값 1991–2020(각국 기상청 제출 · NOAA NCEI 배포,{" "}
          <a
            href="https://www.ncei.noaa.gov/products/wmo-climate-normals"
            className="text-sky underline underline-offset-2"
            rel="noopener"
          >
            ncei.noaa.gov
          </a>
          ) + NASA POWER(퍼블릭 도메인) + 공휴일 Nager.Date. WMO 통합데이터정책(2021)에 따라 출처를 표기합니다.
          WhereSunny는 WMO·NOAA·NASA와 무관한 독립 프로젝트입니다.
        </p>

        <div className="mt-4 flex gap-4 text-[12.5px] font-semibold">
          <a href="/ko/privacy" className="text-sky">
            개인정보 처리방침
          </a>
          <a href="/about" className="text-sky">
            View in English →
          </a>
        </div>
      </div>
    </div>
  );
}
