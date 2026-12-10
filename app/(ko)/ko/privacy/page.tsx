export const metadata = {
  title: "개인정보 처리방침",
  description: "WhereSunny가 저장하는 정보, Google AdSense 쿠키와 광고 설정, Vercel Analytics, NASA POWER 데이터 고지, 문의처를 정리했습니다.",
  alternates: { canonical: "/ko/privacy", languages: { en: "/privacy", ko: "/ko/privacy" } },
};

export default function PrivacyKo() {
  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-screen px-5 pb-14">
        <header className="flex h-14 items-center">
          <a href="/ko" className="flex items-center gap-[7px] text-ink no-underline">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="4.5" fill="#F7A11A" />
              <g stroke="#F7A11A" strokeWidth="2.1" strokeLinecap="round">
                <path d="M12 2.4v2.3M12 19.3v2.3M2.4 12h2.3M19.3 12h2.3M5.2 5.2l1.7 1.7M17.1 17.1l1.7 1.7M18.8 5.2l-1.7 1.7M6.9 17.1l-1.7 1.7" />
              </g>
            </svg>
            <span className="text-[16.5px] font-[780] tracking-[-0.035em]">
              Where<em className="not-italic text-[#E8900C]">Sunny</em>
            </span>
          </a>
        </header>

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

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">2. 브라우저에 저장되는 것</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          마지막으로 고른 설정 두 가지만 이용자의 브라우저 로컬 저장소(localStorage)에 남아요. 온도 단위(°C/°F)와 출발
          도시예요. 이 값은 이용자의 기기 밖으로 전송되지 않으며, 브라우저 데이터를 지우면 함께 사라져요.
        </p>

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">3. 이용 통계(Vercel Analytics)</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          페이지가 얼마나 열리는지 보기 위해 Vercel Analytics를 사용해요. 이 도구는 쿠키를 쓰지 않고 개인을 식별하지
          않는 집계 방식으로 동작하며, 방문한 페이지와 대략적인 국가 수준의 정보만 모아요. 개별 이용자를 추적하거나
          프로필을 만들지 않아요.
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
          모든 날씨 값은 NASA POWER의 2016–2025년 일별 관측을 주 단위로 평균한 값이에요. 예보가 아니라 10년 평균이므로
          실제 여행 날의 날씨와 다를 수 있어요. NASA POWER 데이터는 공개 자료이며, 서비스는 NASA와 무관한 독립
          프로젝트예요.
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
          <a href="mailto:contact@wheresunny.app" className="text-sky underline underline-offset-2">
            contact@wheresunny.app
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
