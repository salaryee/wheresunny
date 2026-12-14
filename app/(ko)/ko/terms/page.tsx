import type { Metadata } from "next";
import { DocCard, DocPage, DocSection, InLink, P, UL } from "@/components/DocPage";
import { baseMetadata, ogImage } from "@/lib/metadata";

const TITLE = "이용약관";
const DESC =
  "WhereSunny 이용약관: 서비스가 제공하는 것, NASA POWER 2016~2025·WMO 1991~2020 기후값을 어떤 범위에서 쓸 수 있는지, 주간 기후값이 예보가 아니며 여행 결과를 보증하지 않는다는 점, 글·등급·디자인·사진의 저작권, 외부 링크와 Google AdSense 광고, 약관 변경 안내.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: "/ko/terms", languages: { en: "/terms", ko: "/ko/terms", "x-default": "/terms" } },
  openGraph: {
    ...baseMetadata.openGraph,
    title: TITLE,
    description: DESC,
    url: "/ko/terms",
    locale: "ko_KR",
    images: [{ url: ogImage("lang=ko"), width: 1200, height: 630, alt: "WhereSunny" }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: [ogImage("lang=ko")] },
};

export default function TermsKo() {
  return (
    <DocPage
      lang="ko"
      title="이용약관"
      lede="WhereSunny(이하 “서비스”, wheresunny.app)는 여행지의 주간 날씨를 알려주는 무료 정보 서비스예요. 이 페이지에서는 서비스가 무엇을 제공하고, 숫자가 무엇을 보증하고 보증하지 않는지, 페이지를 어떻게 써도 되는지, 문의할 때 무엇이 적용되는지 알려드려요."
      meta="시행일: 2026년 12월 13일"
    >
      <DocSection id="service" title="1. 서비스가 하는 일">
        <P>
          서비스는 다루는 여행지마다 한 해의 특정 주간 날씨가 보통 어땠는지를 보여줘요. 주당 비 오는 날 수와 강수량, 낮과
          밤 기온, 습도, 그리고 그 주가 맑음·중간·비로 읽히는지 알려주는 등급이에요. 회원가입도, 계정도, 이용료도 없고 개인
          정보 없이 페이지가 그대로 열려요.
        </P>
        <P>
          서비스는 독립 프로젝트예요. 여행사·투어 운영사·예약 플랫폼·기상 예보 기관이 아니고, WMO·NOAA·NASA나 각국 기상청과
          제휴하거나 그들을 대신하지 않아요. 이 사이트의 어떤 내용도 예약이나 운송 계약, 다른 누군가를 대신한 조언이 아니에요.
        </P>
      </DocSection>

      <DocSection id="use" title="2. 서비스를 쓰는 방법">
        <P>페이지를 읽고, 링크하고, 공유하는 것은 자유예요. 다만 다음은 하지 말아 주세요.</P>
        <UL>
          <li>사이트를 통째로 복제하기 — 미러 사이트, 데이터 전체 덤프, 다른 이름으로 페이지를 다시 올리기</li>
          <li>사이트나 뒤의 데이터 출처에 부담을 주는 대량 자동 요청, 접속·캐시 제한을 우회하려는 시도</li>
          <li>페이지를 방해하거나 코드를 넣는 행위, 공개되지 않은 영역에 접근하려는 시도</li>
          <li>서비스와 이름, 해 심볼을 자기 것으로 소개하거나 우리가 특정 제품을 보증한다고 오해하게 하는 행위</li>
        </UL>
        <P>
          출처와 링크를 밝히고 짧게 인용하는 것은 환영해요. 그게 날씨 가이드를 쓸모 있게 만드는 방법이니까요. 한 문단보다
          많이 옮기거나 주간 수치를 제품에 쓰고 싶다면 먼저 알려주세요:{" "}
          <a href="mailto:wheresunnyapp@gmail.com" className="font-semibold text-sky underline underline-offset-2">
            wheresunnyapp@gmail.com
          </a>
        </P>
      </DocSection>

      <DocSection id="data" title="3. 기상 데이터가 말하는 것과 말하지 않는 것">
        <DocCard className="space-y-2">
          <P>
            <b>이 숫자는 기후 기록이고, 예보가 아니에요.</b> 이 사이트의 비 오는 날 수와 주별 흐름은 NASA POWER 2016~2025년
            일별 관측을 평균한 값이고, 비 오는 날 평년값은 WMO 기후평년값 1991~2020(일강수 1mm 이상 일수)이에요. 그 기간에
            그 주가 보통 어땠는지를 나타내는 값으로, 여행 날짜를 고를 때 참고하는 지표예요.
          </P>
          <P>
            실시간 기상 예보가 아니고, 특정한 해의 특정한 날 날씨가 어떨지는 알려줄 수 없어요. 태풍·폭풍·폭염, 예년보다 이르거나
            늦은 장마·우기, 그 밖의 기상 이변은 그 주를 완전히 바꿔 놓을 수 있고, 맑음 등급인 주에도 비는 올 수 있어요.
          </P>
          <P>
            <b>
              이 사이트로 계획한 여행에서 만나게 될 날씨나 여행의 결과에 대해 법적으로든 그 밖으로든 보증하지 않아요.
            </b>{" "}
            예약하기 전에, 여행하기 전에, 날씨가 안전에 영향을 주는 결정을 할 때는 가려는 나라 기상청의 현재 예보와 특보를
            확인해 주세요. 해상·산악·항공 상황이나 건강에 관한 판단을 이 사이트에 기대지 마세요.
          </P>
        </DocCard>
        <P>
          출처와 계산 방식, 등급 경계는 <InLink href="/ko/data">데이터 페이지</InLink>에 있어요. 숫자가 잘못돼 보이면 알려주세요.
          같은 원본 데이터와 비교해 확인해요 — <InLink href="/ko/contact">문의</InLink>로 보내주시면 돼요.
        </P>
      </DocSection>

      <DocSection id="copyright" title="4. 글·데이터·디자인·사진의 저작권">
        <P>
          이 사이트의 글과 배치, 등급 체계, 주간 집계 방식, 디자인은 WhereSunny의 것이에요. 링크를 붙인 짧은 인용은 괜찮지만
          페이지·화면·집계된 주간 데이터셋을 그대로 옮기는 것은 안 돼요.
        </P>
        <P>
          바탕이 된 관측값은 공개 자료예요. NASA POWER 일별 데이터(2016~2025)와 WMO 기후평년값(1991~2020)을 각자의 이용 조건과
          WMO 통합데이터정책에 따라 출처를 밝혀 쓰고 있어요. 그 자료는 제공 기관의 것이고, 이 사이트는 각 자료의 라이선스가
          허용하는 범위를 넘는 권리를 드리지 않아요.
        </P>
        <P>
          여행지 사진은 위키미디어 공용 등에서 각자의 라이선스(퍼블릭 도메인·CC0·CC BY·CC BY-SA, 촬영자 표기)로 가져왔어요.
          촬영자별 출처 목록은 <InLink href="/ko/about">소개 페이지</InLink>에 있어요. 출처 표기가 잘못됐거나 내려야 할 사진이
          있다면 알려주시면 바로잡거나 삭제할게요.
        </P>
      </DocSection>

      <DocSection id="ads" title="5. 외부 사이트와 광고">
        <P>
          서비스는 무료로 운영되고 Google AdSense 광고로 비용을 충당해요(게시자 <b className="whitespace-nowrap">ca-pub-1943227176261432</b>).
          광고는 Google과 파트너가 고르고 게재하며, 우리가 광고주를 하나하나 고르거나 누가 클릭했는지 보지 않아요. 그 서비스가
          무엇을 저장하는지, 맞춤 광고를 끄는 방법은 <InLink href="/ko/privacy">개인정보 처리방침</InLink>에 있어요.
        </P>
        <P>
          일부 페이지는 기상 서비스, 데이터 제공 기관, 라이선스 원문 같은 다른 사이트로 연결돼요. 그 사이트는 우리 것이 아니고
          내용·약관·개인정보 처리도 각자의 것이에요. 링크가 있다고 그쪽의 모든 내용을 보증하는 것은 아니에요.
        </P>
      </DocSection>

      <DocSection id="availability" title="6. 제공 상태와 변경">
        <P>
          서비스는 있는 그대로 제공돼요. 데이터가 충분히 믿을 만해지면 여행지를 더하고, 그렇지 않으면 뺄 수 있으며, 점검 때문에
          또는 호스팅·데이터 출처에 문제가 생겨 잠시 열리지 않을 수 있어요. 끊김 없이 제공된다고 약속하지 않고, 그에 대한
          구독료나 보상도 없어요.
        </P>
        <P>
          약관은 바뀔 수 있어요. 시행 중인 판과 시행일은 항상 이 페이지에 있고, 중요한 변경은 서비스 화면에서도 알려드려요. 새
          판이 올라온 뒤 서비스를 계속 쓰면 새 판이 적용돼요.
        </P>
      </DocSection>

      <DocSection id="liability" title="7. 책임의 범위">
        <P>
          서비스는 정보 제공과 일정 계획을 위해 제공돼요. 법이 허용하는 범위에서, WhereSunny는 이곳의 정보로 내린 결정에서
          생긴 손해나 비용 — 예약한 여행, 놓친 예약, 날짜 변경, 표시된 평년값과 달랐던 날씨 — 에 책임지지 않아요. 이 조항은
          법으로 제한할 수 없는 책임(고의·중과실 등)을 제한하지 않고, 이용자가 사는 나라 법의 소비자 권리에도 영향을 주지
          않아요.
        </P>
      </DocSection>

      <DocSection id="law" title="8. 준거법">
        <P>
          이 약관은 대한민국 법을 따릅니다. 다른 나라에 사는 소비자로서 서비스를 쓴다면, 이 약관이 그 나라의 강행 소비자 보호
          규정에 따른 보호를 빼앗지는 않아요.
        </P>
      </DocSection>

      <DocSection id="contact" title="9. 문의">
        <P>
          약관에 관한 문의는{" "}
          <a href="mailto:wheresunnyapp@gmail.com" className="font-semibold text-sky underline underline-offset-2">
            wheresunnyapp@gmail.com
          </a>
          으로 보내주세요. 데이터 정정·개선 제안·제휴 문의는 <InLink href="/ko/contact">문의 페이지</InLink>에서 안내해요.
        </P>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] font-semibold">
          <InLink href="/ko/about">소개</InLink>
          <InLink href="/ko/data">데이터와 출처</InLink>
          <InLink href="/ko/privacy">개인정보</InLink>
          <InLink href="/ko/contact">문의</InLink>
          <InLink href="/terms">English</InLink>
        </div>
      </DocSection>
    </DocPage>
  );
}
