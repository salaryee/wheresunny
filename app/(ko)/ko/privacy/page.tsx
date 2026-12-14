import type { Metadata } from "next";
import { DocPage, DocSection, InLink, OutLink, P, UL } from "@/components/DocPage";

export const metadata = {
  title: "개인정보 처리방침",
  description:
    "WhereSunny가 읽고 저장하는 정보: 저장하지 않는 IP 기반 출발지 추정, 브라우저 저장소(온도 단위, 언어 선택, 세션 중복 조회 방지), Vercel Analytics·Google Analytics 4(G-HT3F8VQVTD), Google AdSense(ca-pub-1943227176261432) 맞춤형 광고 쿠키 안내.",
  alternates: { canonical: "/ko/privacy", languages: { en: "/privacy", ko: "/ko/privacy", "x-default": "/privacy" } },
};

export default function PrivacyKo() {
  return (
    <DocPage
      lang="ko"
      title="개인정보 처리방침"
      lede="WhereSunny(이하 “서비스”, wheresunny.app)는 여행지의 주간 날씨를 알려주는 무료 정보 서비스예요. 이 페이지에서는 서비스가 읽는 정보, 브라우저에 남는 정보, 함께 쓰는 외부 서비스, 이용자가 고를 수 있는 것을 알려드려요."
      meta="시행일: 2026년 12월 13일"
    >
      <DocSection id="accounts" title="1. 회원가입과 개인정보">
        <P>
          서비스는 회원가입이 없어요. 이름·이메일·전화번호 같은 개인정보를 받지 않고, 계정을 만들지도 않아요. 날씨를 보는
          데 필요한 정보는 도시 이름과 주간뿐이에요.
        </P>
      </DocSection>

      <DocSection id="ip" title="2. 출발 도시는 접속 정보로 추정하고, 저장하지 않아요">
        <P>
          페이지가 열릴 때 서비스는 호스팅 사업자(Vercel)가 요청에 붙이는 헤더에서 IP를 바탕으로 한 국가·도시를 읽어요.
          이 값은 요청이 처리되는 그 순간에만 다음 용도로 쓰여요.
        </P>
        <UL>
          <li>기온 비교에 쓸 출발 도시를 미리 골라 두기,</li>
          <li>온도 단위 기본값 정하기(한국 등 대부분 °C, 미국 °F),</li>
          <li>한국에서 접속하면 한국어 화면으로 안내하기.</li>
        </UL>
        <P>
          IP 주소 자체는 저장하거나 로그로 남기거나 다른 곳에 넘기지 않아요. 출발 도시도 브라우저에 남기지 않아요. 이전
          버전이 쓰던 <b>ws-from</b> 값은 페이지가 열릴 때 지워요.
        </P>
      </DocSection>

      <DocSection id="browser" title="3. 브라우저에 남는 것">
        <P>이용자 기기에만 남고 밖으로 나가지 않는 값은 세 가지예요.</P>
        <UL>
          <li>
            <b>온도 단위</b> — <b>localStorage</b>의 <b>ws-unit</b>(“c” 또는 “f”). °C/°F를 누르면 기억해 두었다가 다음
            방문에 그 단위로 열어요.
          </li>
          <li>
            <b>언어 선택</b> — KO·EN을 누르면 <b>localStorage</b>의 <b>ws-lang</b>과 <b>ws-lang</b> 쿠키(1년, 같은
            사이트)에 남겨요. IP 기반 한국어 안내가 이용자가 고른 언어를 덮어쓰지 않게 하려는 것이에요.
          </li>
          <li>
            <b>이번 방문에 이미 센 도시</b> — <b>sessionStorage</b>의 <b>ws-city-seen</b>. 이 탭에서 이미 연 도시의 slug를
            담아, 새로 고침해도 같은 조회를 “최근 많이 찾은 여행지”에 두 번 세지 않게 해요. 탭을 닫으면 사라지고 다른
            정보는 담지 않아요.
          </li>
        </UL>
        <P>
          브라우저 데이터를 지우면 모두 사라져요. 시크릿 창에서는 같은 기능이 동작하되 값을 기억하지 못해요.
        </P>
      </DocSection>

      <DocSection id="analytics" title="4. 이용 통계(Vercel Analytics·Google Analytics 4)">
        <P>
          <b>Vercel Analytics</b>는 어떤 페이지가 열리는지 보여줘요. 쿠키를 쓰지 않고 개인을 식별하지 않는 집계 방식으로,
          방문한 페이지와 대략적인 국가 수준의 정보만 모아요. 개별 이용자를 추적하거나 프로필을 만들지 않아요.
        </P>
        <P>
          <b>Google Analytics 4</b>(측정 ID <b className="whitespace-nowrap">G-HT3F8VQVTD</b>)는 어떤 페이지와 여행지를
          보는지, 다음에 어느 페이지로 이동하는지, 대략 어느 나라·기기에서 접속하는지 보여줘요. GA4는 이 사이트에 자체
          쿠키(이름이 <b>_ga</b>로 시작)를 두고, 열린 페이지 주소와 측정 ID, 임의로 만든 클라이언트 식별자를 Google로
          보내요. 사이트에 계정이 없으므로 이름이나 계정 정보는 전달되지 않아요. 브라우저 설정에서 쿠키를 막거나{" "}
          <OutLink href="https://tools.google.com/dlpage/gaoptout">Google 애널리틱스 차단 부가기능</OutLink>으로 거부할 수
          있어요.
        </P>
      </DocSection>

      <DocSection id="ads" title="5. 광고(Google AdSense)">
        <P>
          서비스는 무료로 운영되며 광고로 비용을 충당해요. Google AdSense 게시자 ID는{" "}
          <b className="whitespace-nowrap">ca-pub-1943227176261432</b>이고, 사이트 소유 확인 스크립트가 모든 페이지의 head에
          들어 있어요. 광고가 표시되는 경우 다음 내용이 적용돼요.
        </P>
        <UL>
          <li>
            Google을 포함한 제3자 판매자는 쿠키를 사용해 이 사이트와 다른 사이트의 이전 방문 기록을 바탕으로 광고를
            게재해요. 이것이 맞춤형 광고예요.
          </li>
          <li>
            Google의 광고 쿠키 사용으로 Google과 파트너가 이 사이트 및 다른 사이트 방문 기록을 바탕으로 광고를 보여줄 수
            있어요.
          </li>
          <li>
            맞춤 광고를 원하지 않으면 <OutLink href="https://adssettings.google.com">Google 광고 설정</OutLink>에서 끌 수
            있어요. 제3자 판매자의 쿠키는 <OutLink href="https://www.aboutads.info">www.aboutads.info</OutLink>에서도 관리할
            수 있어요.
          </li>
          <li>
            광고 판매 권한은 <InLink href="/ads.txt">/ads.txt</InLink> 파일에 공개되어 있어요.
          </li>
        </UL>
      </DocSection>

      <DocSection id="weather" title="6. 날씨 데이터">
        <P>
          비 오는 날 수는 WMO 기후평년값 1991–2020(일강수 1mm 이상 일수, 각국 기상청 제출·NOAA NCEI 배포)을 기준으로 하고,
          주별 흐름·기온·습도는 NASA POWER 2016–2025년 일별 관측을 주 단위로 평균한 값이에요. 예보가 아니라 장기 평균이에요.
          두 자료 모두 공개 자료이며 WMO 통합데이터정책에 따라 출처를 표기해요. 자세한 출처와 방식은{" "}
          <InLink href="/ko/data">데이터 페이지</InLink>에 있어요. 서비스는 WMO·NOAA·NASA와 무관한 독립 프로젝트예요.
        </P>
      </DocSection>

      <DocSection id="children" title="7. 아동의 개인정보">
        <P>서비스는 만 13세 미만 아동을 대상으로 하지 않으며, 아동의 개인정보를 알면서 수집하지 않아요.</P>
      </DocSection>

      <DocSection id="choices" title="8. 이용자의 선택">
        <UL>
          <li>브라우저 설정에서 쿠키를 막거나 삭제할 수 있어요. 사이트 데이터를 지우면 저장된 단위와 언어도 사라져요.</li>
          <li>브라우저에서 <b>_ga</b> 쿠키를 거부하거나 위의 애널리틱스 차단 부가기능을 쓸 수 있어요.</li>
          <li>맞춤 광고는 Google 광고 설정이나 www.aboutads.info에서 끌 수 있어요.</li>
          <li>시크릿 창을 쓰면 IP 기반 출발지 추정은 그대로 이뤄지지만, 탭을 닫은 뒤에는 아무것도 남지 않아요.</li>
        </UL>
      </DocSection>

      <DocSection id="contact" title="9. 문의">
        <P>
          개인정보나 데이터에 관한 문의는{" "}
          <a href="mailto:wheresunnyapp@gmail.com" className="font-semibold text-sky underline underline-offset-2">
            wheresunnyapp@gmail.com
          </a>
          으로 보내주세요.
        </P>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] font-semibold">
          <InLink href="/ko/about">소개</InLink>
          <InLink href="/ko/data">데이터와 출처</InLink>
          <InLink href="/privacy">English</InLink>
        </div>
      </DocSection>

      <DocSection id="changes" title="10. 변경 안내">
        <P>
          방침이 바뀌면 이 페이지에 새 시행일과 함께 올려요. 중요한 변경은 서비스 화면에서도 알려드려요.
        </P>
      </DocSection>
    </DocPage>
  );
}
