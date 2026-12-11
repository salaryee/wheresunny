import { SiteHeader } from "@/components/SiteHeader";
export const metadata = {
  title: "개인정보 처리방침",
  description: "WhereSunny가 저장하는 정보, Google AdSense 쿠키와 광고 설정, Vercel Analytics·Google Analytics 이용 통계, WMO 기후평년값·NASA POWER 데이터 고지, 문의처를 정리했습니다.",
  alternates: { canonical: "/ko/privacy", languages: { en: "/privacy", ko: "/ko/privacy" } },
};

export default function PrivacyKo() {
  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-screen px-5 pb-14">
        <SiteHeader lang="ko" />

        <h1 className="mt-4 text-[28px] font-[770] leading-[1.16] tracking-[-0.038em]">개인정보 처리방침</h1>
        <p className="mt-2 text-[13px] font-semibold text-[#475569]">시행일: 2026년 12월 11일</p>

        <p className="mt-4 text-[13.5px] leading-[1.65] text-ink2">
          WhereSunny(이하 “서비스”, wheresunny.app)는 여행지의 주간 날씨를 알려주는 무료 정보 서비스예요. 이 페이지에서는
          서비스가 어떤 정보를 저장하고, 어떤 외부 서비스를 쓰며, 이용자가 무엇을 선택할 수 있는지 알려드려요.
        </p>

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">1. 회원가입과 개인정보</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          서비스는 회원가입이 없어요. 이름·이메일·전화번호 같은 개인정보를 받지 않고, 계정을 만들지도 않아요. 날씨를
          보는 데 필요한 정보는 도시 이름과 주간뿐이에요.
        </p>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          접속한 국가·도시는 호스팅 사업자(Vercel)가 요청에 붙이는 IP 기반 헤더로 그 순간에만 확인해요. 출발 도시와
          온도 단위의 기본값을 맞추는 데만 쓰고, IP 주소를 저장하거나 로그로 남기지 않아요. 한국에서 접속하면 한국어
          화면으로 안내하는 데에도 같은 값만 써요.
        </p>

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">2. 브라우저에 저장되는 것</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          마지막으로 고른 설정 두 가지만 이용자의 브라우저 로컬 저장소(localStorage)에 남아요. 온도 단위(°C/°F)와 출발
          도시예요. 이 값은 이용자의 기기 밖으로 전송되지 않으며, 브라우저 데이터를 지우면 함께 사라져요.
        </p>

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">3. 이용 통계(Vercel Analytics·Google Analytics)</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          페이지가 얼마나 열리는지 보기 위해 Vercel Analytics를 사용해요. 이 도구는 쿠키를 쓰지 않고 개인을 식별하지
          않는 집계 방식으로 동작하며, 방문한 페이지와 대략적인 국가 수준의 정보만 모아요. 개별 이용자를 추적하거나
          프로필을 만들지 않아요.
        </p>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          어떤 페이지와 여행지를 보는지, 다음에 어느 페이지로 이동하는지, 대략 어느 나라·기기에서 접속하는지를 보기 위해
          Google Analytics 4(GA4, 측정 ID <b className="whitespace-nowrap">G-HT3F8VQVTD</b>)도 사용해요. GA4는 이 사이트가
          설정하는 쿠키(이름이 <b>_ga</b>로 시작)를 쓰고, 열린 페이지 주소와 측정 ID를 Google로 보내요. 사이트에 계정이
          없으므로 이름이나 계정 정보는 전달되지 않아요. 브라우저 설정에서 쿠키를 막거나{" "}
          <a href="https://tools.google.com/dlpage/gaoptout" className="text-sky underline underline-offset-2" rel="noopener">
            Google 애널리틱스 차단 부가기능
          </a>
          으로 거부할 수 있어요.
        </p>

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">4. 광고(Google AdSense)</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          서비스는 무료로 운영되며, 광고를 통해 비용을 충당해요. Google AdSense 게시자 ID는{" "}
          <b className="whitespace-nowrap">ca-pub-1943227176261432</b>이고, 사이트 소유 확인 스크립트가 모든 페이지의 head에 들어 있어요. 광고가
          표시되는 경우 다음 내용이 적용돼요.
        </p>
        <ul className="mt-2 space-y-2 pl-4 text-[13.5px] leading-[1.65] text-ink2">
          <li>
            Google을 포함한 제3자 판매자는 쿠키를 사용해 이 사이트와 다른 사이트의 이전 방문 기록을 바탕으로 광고를
            게재할 수 있어요.
          </li>
          <li>
            Google의 광고 쿠키 사용으로 Google과 파트너가 이 사이트 및 다른 사이트 방문 기록을 바탕으로 광고를 보여줄
            수 있어요.
          </li>
          <li>
            맞춤 광고를 원하지 않으면{" "}
            <a href="https://www.google.com/settings/ads" className="text-sky underline underline-offset-2" rel="noopener">
              Google 광고 설정
            </a>
            에서 끌 수 있어요. 제3자 판매자의 쿠키는{" "}
            <a href="https://www.aboutads.info/choices/" className="text-sky underline underline-offset-2" rel="noopener">
              aboutads.info
            </a>
            에서도 관리할 수 있어요.
          </li>
          <li>
            광고 판매 권한은 <a href="/ads.txt" className="text-sky underline underline-offset-2">/ads.txt</a> 파일에
            공개되어 있어요.
          </li>
        </ul>

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">5. 날씨 데이터</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          비 오는 날 수는 WMO 기후평년값 1991–2020(각국 기상청이 제출하고 NOAA NCEI가 배포하는 일강수 1mm 이상 일수)을
          기준으로 하고, 주별 흐름·기온·습도는 NASA POWER의 2016–2025년 일별 관측을 주 단위로 평균한 값이에요. 예보가
          아니라 장기 평균이므로 실제 여행 날의 날씨와 다를 수 있어요. 두 자료 모두 공개 자료이고, WMO 통합데이터정책에
          따라 출처를 표기합니다. 서비스는 WMO·NOAA·NASA와 무관한 독립 프로젝트예요.
        </p>

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">6. 아동의 개인정보</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          서비스는 만 13세 미만 아동을 대상으로 하지 않으며, 아동의 개인정보를 알면서 수집하지 않아요.
        </p>

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">7. 이용자의 선택</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          브라우저 설정에서 쿠키를 막거나 삭제할 수 있고, 사이트 데이터를 지우면 저장된 설정도 사라져요. 광고 쿠키는
          위의 Google 광고 설정에서 따로 끌 수 있어요.
        </p>

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">8. 문의</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          개인정보나 데이터에 관한 문의는{" "}
          <a href="mailto:todayoung2022@gmail.com" className="text-sky underline underline-offset-2">
            todayoung2022@gmail.com
          </a>
          으로 보내주세요. 확인하는 대로 답변드릴게요.
        </p>

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">9. 변경 안내</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          방침이 바뀌면 이 페이지에 새 시행일과 함께 올려요. 중요한 변경은 서비스 화면에서도 알려드려요.
        </p>

        <div className="mt-8 flex gap-4 text-[12.5px] font-semibold">
          <a href="/ko/about" className="text-sky">
            소개
          </a>
          <a href="/privacy" className="text-sky">
            English
          </a>
        </div>
      </div>
    </div>
  );
}
