import { SiteHeader } from "@/components/SiteHeader";

export default function NotFoundKo() {
  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-screen px-5">
        <SiteHeader lang="ko" />
        <div className="flex min-h-[calc(100vh-56px)] flex-col items-center justify-center pb-12 text-center">
          <span className="text-[34px] leading-none" aria-hidden="true">
            🧭
          </span>
          <h1 className="mt-4 text-[24px] font-[770] leading-[1.25] tracking-[-0.03em] [word-break:keep-all]">
            이 여행지는 찾지 못했어요
          </h1>
          <p className="mt-2 text-[13.5px] font-medium leading-[1.55] text-[#475569] [word-break:keep-all]">
            주소가 바뀌었거나, 아직 준비하지 않은 도시예요.
            <br />
            다른 여행지를 찾아볼까요?
          </p>
          <a
            href="/ko"
            className="mt-5 rounded-xl bg-[#0F1728] px-4 py-3 text-[13.5px] font-bold text-white no-underline"
          >
            여행지 찾으러 가기
          </a>
          <div className="mt-4 flex gap-4 text-[12.5px] font-semibold text-[#475569]">
            <a href="/ko/about" className="text-[#475569]">
              소개
            </a>
            <a href="/ko/privacy" className="text-[#475569]">
              개인정보
            </a>
            <a href="/" className="text-[#475569]" hrefLang="en">
              English
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
