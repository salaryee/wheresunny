import type { Metadata } from "next";
import { DocCard, DocPage, DocSection, InLink, P, UL } from "@/components/DocPage";
import { baseMetadata, ogImage } from "@/lib/metadata";

const TITLE = "문의 — 데이터 제보, 이용 문의, 제휴";
const DESC =
  "WhereSunny에 연락하는 방법. 도시·주간 수치가 잘못됐을 때의 데이터 제보와 오류 수정, 서비스 이용 문의와 개선 제안, 제휴·광고 문의를 한 주소에서 받습니다. 영어와 한국어 모두 답장합니다.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: "/ko/contact", languages: { en: "/contact", ko: "/ko/contact", "x-default": "/contact" } },
  openGraph: {
    ...baseMetadata.openGraph,
    title: TITLE,
    description: DESC,
    url: "/ko/contact",
    locale: "ko_KR",
    images: [{ url: ogImage("lang=ko"), width: 1200, height: 630, alt: "WhereSunny" }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: [ogImage("lang=ko")] },
};

const EMAIL = "wheresunnyapp@gmail.com";

export default function ContactKo() {
  return (
    <DocPage
      lang="ko"
      title="문의"
      lede="한 주소에서 모두 받아요. 영어와 한국어 모두 괜찮고, 어느 페이지를 보고 있었는지 함께 적어주시면 답장이 빨라져요."
      meta="보통 영업일 기준 2~3일 안에 답장해요"
    >
      <DocCard className="mt-1">
        <p className="m-0 text-[13px] font-semibold leading-[1.6] text-[#5A6678]">이메일</p>
        <a
          href={`mailto:${EMAIL}`}
          className="mt-1 block text-[19px] font-extrabold leading-[1.3] tracking-[-0.03em] text-sky underline underline-offset-2 sm:text-[21px]"
        >
          {EMAIL}
        </a>
        <p className="m-0 mt-[6px] text-[12.5px] font-medium leading-[1.6] text-[#475569] [word-break:keep-all]">
          전화와 우편 주소는 없어요. 질문과 답이 한 곳에 남도록 이메일로만 받아요. 보내주신 메일은 모두 읽고, 데이터를 확인해야
          하는 정정 요청은 단순한 질문보다 조금 더 걸릴 수 있어요.
        </p>
      </DocCard>

      <DocSection id="data" title="1. 데이터 제보와 오류 수정">
        <P>
          도시 정보나 특정 주간의 수치가 잘못돼 보이면 알려주세요. 원본 데이터와 맞춰 확인할게요. 주간 수치는 NASA POWER 일별
          관측(2016~2025)과 WMO 기후평년값(1991~2020)을 평균한 값이라, 페이지와 그 숫자가 어긋나는 것은 고칠 수 있는
          문제예요. 이런 메일이 가장 도움이 돼요.
        </P>
        <P>빠르게 처리하려면 이렇게 적어주세요.</P>
        <UL>
          <li>
            <b>어느 페이지인지</b> — 주소(<b>/ko/city/da-nang</b>, <b>/ko/month/2</b>, <b>/ko/compare/…</b>)나 도시와 주간
            (“다낭 20주차”)처럼요.
          </li>
          <li>
            <b>화면에 뭐라고 나오는지</b> — “주당 비 3일”인지 “비 거의 없음”인지, 어느 수치(비·기온·등급)가 문제인지요.
          </li>
          <li>
            <b>대신 어떻게 나와야 한다고 보는지</b>와 그 근거 — 그곳에서 직접 겪은 날씨, 또는 해당국 기상청 관측값이요.
          </li>
          <li>숫자가 아니라 화면 문제라면 스크린샷 한 장이면 충분해요.</li>
        </UL>
        <P>
          우리 잘못 — 오타, 다른 문자로 표기된 이름, 끊긴 링크, 나라·권역이 잘못 붙은 도시 — 은 확인되는 대로 고쳐요. 반대로
          데이터 자체의 한계인 경우(예: NASA 55×69km 격자가 가까운 두 해안의 차이를 뭉개는 것)에는 숫자를 조용히 바꾸지 않고
          그 이유를 알려드려요. 어떻게 다루는지는 <InLink href="/ko/data">데이터 페이지</InLink>에 적혀 있어요.
        </P>
      </DocSection>

      <DocSection id="service" title="2. 서비스 이용 문의와 개선 제안">
        <P>
          페이지가 열리지 않거나, 문장이 헷갈리거나, 있었으면 하는 주간·비교·그래프가 있으면 알려주세요. 화면 문제라면 기기와
          브라우저를 함께 적어주세요(“아이폰 13 사파이어에서 52주 격자가 옆으로 밀려요”처럼요). 화면은 390px·360px 폰 기준으로
          확인하고 있어서 그 정보가 어디서 깨졌는지 알려줘요.
        </P>
        <UL>
          <li>사이트에 계정이 없어서 재설정할 비밀번호나 로그인할 곳이 없어요.</li>
          <li>
            무엇을 저장하고 저장하지 않는지는 <InLink href="/ko/privacy">개인정보 처리방침</InLink>에 있어요. 짧게 말하면 계정도,
            이름도, 이메일도 받지 않고, 접속 정보로 추정한 출발 도시는 저장하지 않아요.
          </li>
          <li>
            1년을 월평균이 아니라 52주로 나눈 이유는 <InLink href="/ko/about">소개 페이지</InLink>에서 설명해요.
          </li>
        </UL>
        <P>
          다시 찾아오고 싶게 만드는 제안이 가장 값진 메일이에요. 특정 권역 도시를 더 원하는지, 나라별 월 화면이 필요한지, 다른
          언어가 필요한지 — 무엇이 없어서 아쉬운지와 어디에 쓰려는지 적어주시면 다음 판을 고르는 기준이 돼요.
        </P>
      </DocSection>

      <DocSection id="business" title="3. 제휴·비즈니스·광고 문의">
        <P>비즈니스 쪽 문의도 같은 주소로 받아요. 제목에 “제휴”나 “광고”를 적어주시면 빨라요.</P>
        <UL>
          <li>
            <b>광고·스폰서십</b> — 지금은 Google AdSense로 운영하고 있어요. 직접 지면, 스폰서십, 캠페인 제안은 환영해요.
          </li>
          <li>
            <b>데이터·콘텐츠</b> — 기사·앱·여행 상품에 주간 수치나 비교를 쓰기, 데이터 일부를 라이선스하기. 출처를 밝힌 짧은
            인용은 자유롭게, 그 이상은 이야기해 봐요.
          </li>
          <li>
            <b>취재</b> — 계산 방식과 출처, 등급 경계를 설명해 드리고, 수치는 한계와 함께 전달해요.
          </li>
          <li>
            <b>번역·현지판</b> — 지금은 영어와 한국어로 운영하고 있어요. 다른 언어는 검토 중이에요.
          </li>
        </UL>
        <P>
          회사나 매체, 어떤 것을 생각하고 있는지, 대략의 일정을 함께 적어주세요. 필요한 페이지나 데이터를 짚어주는 제안에는
          형식적인 답장 대신 실제 답을 드려요.
        </P>
      </DocSection>

      <DocSection id="elsewhere" title="4. 이미 적혀 있는 답">
        <P>대부분의 질문은 이미 페이지에 답이 있어요. 메일을 주고받는 것보다 그쪽이 짧아요.</P>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] font-semibold">
          <InLink href="/ko/about">소개 — 왜 52주인가</InLink>
          <InLink href="/ko/data">데이터와 출처</InLink>
          <InLink href="/ko/privacy">개인정보</InLink>
          <InLink href="/ko/terms">이용약관</InLink>
          <InLink href="/contact">English</InLink>
        </div>
        <P className="mt-1">
          서비스는 독립 프로젝트이고 WMO·NOAA·NASA나 각국 기상청과 무관해요. 그 기관이 낸 수치 자체에 관한 질문은 그 기관에,
          이 사이트가 그 수치를 어떻게 썼는지에 관한 질문은 여기로 보내주세요.
        </P>
      </DocSection>
    </DocPage>
  );
}
