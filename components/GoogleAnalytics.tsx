import Script from "next/script";

/** GA4 측정 ID — WhereSunny 전용 속성(wheresunny.app). */
export const GA_MEASUREMENT_ID = "G-HT3F8VQVTD";

/**
 * Google Analytics 4 (gtag.js).
 * - next/script 의 afterInteractive 로 내려 화면 렌더를 막지 않는다.
 * - Vercel Analytics(<Analytics />)와 애드센스는 각자 자리를 지키고, 이 스크립트는 따로 붙는다.
 * - (en)·(ko) 두 레이아웃이 각각 <html> 을 그리므로 양쪽에 모두 넣는다.
 */
export default function GoogleAnalytics() {
  return (
    <>
      <Script
        id="ga4-gtag-loader"
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
        strategy="afterInteractive"
      />
      <Script id="ga4-gtag-config" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_MEASUREMENT_ID}');`}
      </Script>
    </>
  );
}
