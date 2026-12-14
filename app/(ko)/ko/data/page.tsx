import type { Metadata } from "next";
import { CITY_COUNT, EXCLUDED_CITIES, REGIONAL_CITIES, STATION_CITIES } from "@/lib/data";
import { DocCard, DocPage, DocSection, InLink, OutLink, P, StatRow, UL } from "@/components/DocPage";

export const metadata: Metadata = {
  title: "데이터와 출처 — NASA POWER·WMO 평년값·GeoNames",
  description:
    `${CITY_COUNT}개 여행지 52주의 근거: NASA POWER 일별 자료(2016–2025), WMO 1991–2020 기후평년값, 1.0mm 강수일 기준, 일수×강수량(mm) 복합 판정, 여행 쾌적도 점수, 연 1회 갱신 주기를 정리했습니다.`,
  alternates: { canonical: "/ko/data", languages: { en: "/data", ko: "/ko/data", "x-default": "/data" } },
};

export default function DataKo() {
  return (
    <DocPage
      lang="ko"
      title="데이터와 출처"
      lede="WhereSunny의 모든 숫자는 공개 기후 자료에서 나와요. 어떤 자료를 쓰고, 한 주를 어떻게 계산하고, 등급과 쾌적도 점수가 무엇을 뜻하며, 언제 새로 고치는지 이 페이지에 정리했어요."
      meta="2026년 1월 갱신 · 2027년 1월 재계산 예정"
    >
      <StatRow
        items={[
          { value: String(CITY_COUNT), label: "여행지" },
          { value: "52", label: "1년의 주" },
          { value: "2016–2025", label: "NASA POWER 일자료" },
          { value: "1991–2020", label: "WMO 기후평년값" },
        ]}
      />

      <DocSection id="weeks" title="1. 한 주는 실제 달력의 한 주예요">
        <P>
          1년을 52칸으로 나눠요. 1주는 <b>1월 1–7일</b>, 2주는 1월 8–14일, 52주는 <b>12월 24–31일</b>이에요. 한 달에
          네 주씩 끼워 넣는 방식이 아니라 실제 달력 그대로라서, 카드에 적힌 “9월 2주”와 도시 화면이 그리는 7일은 같은
          날짜예요.
        </P>
        <P>
          주 하나의 값은 약 <b>70일</b>(10년 × 7일)의 평균이에요. 여기에 앞뒤 주를 섞는 3주 스무딩(0.25 · 이전 주 +
          0.50 · 이번 주 + 0.25 · 다음 주, 연말은 새해로 이어짐)을 한 번 더 적용해 한 주의 튀는 값이 계절의 흐름을
          흐트러뜨리지 않게 했어요.
        </P>
      </DocSection>

      <DocSection id="rainy-days" title="2. 비 오는 날의 기준은 1.0mm">
        <P>
          하루 강수량이 <b>1.0mm 이상</b>이면 비 오는 날로 세요. WMO가 “일강수 1mm 이상 일수”(DP01)를 셀 때 쓰는 기준과
          같아요. 이보다 적은 이슬비는 여행을 망친 날로 치지 않아요.
        </P>
        <P>
          한 달에 비 오는 날이 며칠인지는 모델 원값이 아니라 그 도시의 WMO 평년값이 정해요. NASA POWER는 비 오는 날을
          중간값 기준 39% 더 세기 때문이에요(마닐라 ×2.4, 방콕 ×1.8). 평년값이 한 달의 비율을 정하고, ×7로 한 주를
          만들며, NASA 일별 자료는 그달 안에서 <i>어느 주가 더 젖은지</i>를 정해요. 화면에는 “주당 비 1일”처럼 날수로만
          적고 소수점은 쓰지 않아요.
        </P>
      </DocSection>

      <DocSection id="grade" title="3. 얼마나 오는지, 그리고 스콜 보정">
        <P>
          비 오는 날 수만으로는 부족해요. 3mm씩 오는 사흘과 장대비가 쏟아지는 사흘은 같은 여행이 아니에요. 그래서 두 번째
          축으로 그 주의 강수량(mm, 같은 관측소·같은 기간의 PRCP)을 함께 봐요. 네 등급은 두 축을 같이 읽어요.
        </P>
        <DocCard>
          <UL>
            <li>
              <b>☀️ 아주 맑음</b> — 비 오는 날 1.5일 이하 <i>그리고</i> 주간 25mm 이하
            </li>
            <li>
              <b>🌤️ 대체로 맑음</b> — 2.5일 이하 <i>그리고</i> 50mm 이하
            </li>
            <li>
              <b>🌧️ 비 잦음</b> — 4.5일 이상, <i>또는</i> 비 오는 날 2일 이상이면서 일수 × mm가 90 이상(적게 와도 몰아서
              오는 경우)
            </li>
            <li>
              <b>⛅ 맑다 흐렸다</b> — 나머지
            </li>
          </UL>
        </DocCard>
        <P>
          낮 최고기온이 36°C 이상이거나 5°C 미만인 주는 🌤️까지만 줄 수 있어요. 극단적인 주를 “가장 맑은 하늘”로 팔지
          않으려는 장치예요. mm는 등급을 정하는 데 쓰고, 홈 화면에는 표시하지 않아요.
        </P>
      </DocSection>

      <DocSection id="comfort" title="4. 여행 쾌적도 점수(0~100)">
        <P>
          주마다 점수 하나를 함께 계산해요. 주의 순위를 정하고, 달별 “어디가 맑을까” 순위를 매기는 데 써요. 여행자가
          실제로 느끼는 세 가지를 섞은 값이에요.
        </P>
        <DocCard>
          <UL>
            <li>
              <b>건조 60%</b> — 1 − 그 주의 강수 확률
            </li>
            <li>
              <b>기온 27%</b> — 평균 23.5°C에서 가장 좋고, 종 모양으로 떨어져요(σ 9.5°C)
            </li>
            <li>
              <b>습도 13%</b> — 55% 이하면 만점, 그 위로는 떨어져요(σ 26)
            </li>
          </UL>
        </DocCard>
        <P>
          계산값은 반올림해 1~100으로 잘라요. 같은 도시에서 96점인 주가 82점인 주보다 덜 젖고 더 편하다는 뜻이고, 비가
          전혀 오지 않는다고 약속하는 값도, 예보도 아니에요.
        </P>
      </DocSection>

      <DocSection id="sources" title="5. 자료 출처">
        <div className="grid gap-2 sm:grid-cols-2">
          <DocCard>
            <b className="block text-[13.5px] font-extrabold tracking-[-0.02em] text-[#0F1728]">NASA POWER</b>
            <span className="mt-[4px] block text-[12.5px] font-medium leading-[1.6] text-[#475569]">
              2016–2025년 10년치 일별 <code className="text-[11.5px]">T2M_MAX</code>, <code className="text-[11.5px]">T2M_MIN</code>,{" "}
              <code className="text-[11.5px]">PRECTOTCORR</code>, <code className="text-[11.5px]">RH2M</code>. 격자는 0.5° ×
              0.625°(약 55 × 69km)이고 공개 자료(퍼블릭 도메인)예요. 주별 흐름·기온·습도를 맡아요.
            </span>
          </DocCard>
          <DocCard>
            <b className="block text-[13.5px] font-extrabold tracking-[-0.02em] text-[#0F1728]">WMO 기후평년값</b>
            <span className="mt-[4px] block text-[12.5px] font-medium leading-[1.6] text-[#475569]">
              1991–2020년 월별 평년값 — 일강수 1mm 이상 일수(DP01)와 강수량(PRCP). 각국 기상청이 WMO에 제출하고 NOAA
              NCEI가 배포한 자료예요. {STATION_CITIES}개 도시는 150km 안의 자기 관측소 값을, {REGIONAL_CITIES}개 도시는
              인접 평년 관측소에서 잰 권역 × 월 보정값을 써요.
            </span>
          </DocCard>
          <DocCard>
            <b className="block text-[13.5px] font-extrabold tracking-[-0.02em] text-[#0F1728]">TourismAPI 성수기 지수</b>
            <span className="mt-[4px] block text-[12.5px] font-medium leading-[1.6] text-[#475569]">
              125개국의 월별 국제선 도착 지수(100 = 평균인 달, 2025년 말까지 자료). 성수기·비수기 표시에만 써요. 자료가
              없는 나라는 계절 표기를 하지 않아요.
            </span>
          </DocCard>
          <DocCard>
            <b className="block text-[13.5px] font-extrabold tracking-[-0.02em] text-[#0F1728]">GeoNames (CC BY 4.0)</b>
            <span className="mt-[4px] block text-[12.5px] font-medium leading-[1.6] text-[#475569]">
              지명, 국가 코드, 도시 중심 좌표를 확인하고 NASA 요청이 맞는 격자칸을 가리키게 하는 데 썼어요.{" "}
              <OutLink href="https://www.geonames.org/">CC BY 4.0</OutLink> 라이선스예요.
            </span>
          </DocCard>
          <DocCard>
            <b className="block text-[13.5px] font-extrabold tracking-[-0.02em] text-[#0F1728]">Nager.Date</b>
            <span className="mt-[4px] block text-[12.5px] font-medium leading-[1.6] text-[#475569]">
              나라별 공휴일. 그 주에 가격과 혼잡을 바꾸는 공휴일이 있는지 알려줄 때 써요.
            </span>
          </DocCard>
          <DocCard>
            <b className="block text-[13.5px] font-extrabold tracking-[-0.02em] text-[#0F1728]">사진</b>
            <span className="mt-[4px] block text-[12.5px] font-medium leading-[1.6] text-[#475569]">
              위키미디어 공용, 1200×630으로 잘라 써요. CC BY·CC BY-SA 사진은 저작자를{" "}
              <InLink href="/ko/about#photos">소개 페이지</InLink>에 이름으로 밝혀요.
            </span>
          </DocCard>
        </div>
      </DocSection>

      <DocSection id="excluded" title="6. 목록에서 빼는 도시">
        <P>
          {EXCLUDED_CITIES.length}개 도시는 사이트에서 빼요. 가장 가까운 평년 관측소가 수백 킬로미터 떨어진 다른 기후대에 있으면
          권역 보정이 실제 우기를 맑음으로 칠 수 있어요. 위키백과 기후표의 12개월 강수량과 모델 값을 대조했을 때, 이 도시들(
          {EXCLUDED_CITIES.map((c) => c.ko).join(", ")})은 가장 비가 많은 달을 “대체로 맑음”으로 보여서 맑다고 팔지 않으려고
          뺐어요. 보정이 맞는 도시 — 다낭, 발리, 뭄바이 — 는 남겨요.
        </P>
      </DocSection>

      <DocSection id="schedule" title="7. 언제 새로 고치나요">
        <P>
          자료는 <b>매년 1월에 한 번</b> 다시 만들어요. 지난해까지 10년치 NASA 일별 자료로 계산하고, 그 결과로 모든 화면을
          새로 생성해요. WMO 평년값은 다음 평년 기간까지 그대로라서, 다시 계산해도 비 오는 날 수준은 흔들리지 않아요.
          성수기 지수도 이때 함께 갱신하고, 관광 자료는 보통 두어 달 늦게까지 들어와요.
        </P>
      </DocSection>

      <DocSection id="limits" title="8. 이 데이터가 아닌 것">
        <UL>
          <li>
            <b>예보가 아니에요.</b> 모든 값은 장기 평균, 곧 확률이에요. 날짜를 정해 놓고 “비가 안 온다”고 약속하는
            값이 아니고, 맑은 주에도 비가 올 수 있어요.
          </li>
          <li>
            <b>거리 단위가 아니에요.</b> NASA 격자칸은 약 55 × 69km이고 평년 관측소는 보통 도시에서 몇 킬로미터 떨어져
            있어서, 해안과 내륙의 미세 기후는 구분하지 못해요. 발리·롬복·푸꾸옥 같은 섬은 바다 건너 관측소를 쓰는 경우가
            있어 오차가 더 커요.
          </li>
          <li>
            <b>가격 자료가 아니에요.</b> 성수기 지수는 도착객 수를 세는 값이라 항공권·숙박 요금과 다르게 움직일 수
            있어요.
          </li>
        </UL>
      </DocSection>

      <DocSection id="corrections" title="9. 정정 요청">
        <P>
          아는 도시의 숫자가 이상하면 도시와 주를 적어 보내주세요. 관측소 평년값과 대조해 확인할게요:{" "}
          <a href="mailto:wheresunnyapp@gmail.com" className="font-semibold text-sky underline underline-offset-2">
            wheresunnyapp@gmail.com
          </a>
          . WhereSunny는 WMO·NOAA·NASA와 무관한 독립 프로젝트예요.
        </P>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] font-semibold">
          <InLink href="/ko/about">소개</InLink>
          <InLink href="/ko/privacy">개인정보 처리방침</InLink>
          <InLink href="/data">English →</InLink>
        </div>
      </DocSection>
    </DocPage>
  );
}
