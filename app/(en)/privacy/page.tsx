import { SiteHeader } from "@/components/SiteHeader";
export const metadata = {
  title: "Privacy Policy",
  description:
    "What WhereSunny stores, how Google AdSense cookies and ads settings work, Vercel Analytics and Google Analytics usage statistics, our WMO climate normals and NASA POWER data notice, and how to reach us.",
  alternates: { canonical: "/privacy", languages: { en: "/privacy", ko: "/ko/privacy" } },
};

export default function Privacy() {
  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-screen px-5 pb-14">
        <SiteHeader lang="en" />

        <h1 className="mt-4 text-[28px] font-[770] leading-[1.15] tracking-[-0.038em]">Privacy Policy</h1>
        <p className="mt-2 text-[13px] font-semibold text-[#475569]">Effective December 11, 2026</p>

        <p className="mt-4 text-[13.5px] leading-[1.65] text-ink2">
          WhereSunny (“the service”, wheresunny.app) is a free guide to weekly travel weather. This page explains what the
          service stores, which outside services it uses, and what you can choose.
        </p>

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">1. No accounts, no personal details</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          There is no sign-up. We do not ask for your name, email or phone number, and we do not create an account for
          you. Showing a week’s weather needs only a destination and a week of the year.
        </p>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          Your country and city are read once from the IP-based headers our host (Vercel) attaches to the request — only
          to preselect a departure city and a temperature unit, and to point a Korean reader at the Korean page. The IP
          address itself is not stored, logged or shared.
        </p>

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">2. What stays in your browser</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          Two settings are kept in your browser’s local storage: your temperature unit (°C/°F) and your departure city.
          They never leave your device, and clearing your browser data removes them.
        </p>

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">3. Usage analytics (Vercel Analytics and Google Analytics)</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          We use Vercel Analytics to see which pages are opened. It runs without cookies and reports aggregate page views
          and coarse country-level information. It does not identify individual visitors or build profiles.
        </p>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          We also use Google Analytics 4 (GA4, measurement ID <b className="whitespace-nowrap">G-HT3F8VQVTD</b>) to see
          which pages and destinations are read, which pages a visit moves to next, and roughly which country and device
          type it comes from. GA4 works with cookies set by this site (names beginning <b>_ga</b>) and sends the page you
          opened and the measurement ID to Google; it is not sent your name or any account details, because the site has
          no accounts. You can block these cookies in your browser settings or with{" "}
          <a href="https://tools.google.com/dlpage/gaoptout" className="text-sky underline underline-offset-2" rel="noopener">
            Google’s Analytics opt-out add-on
          </a>
          .
        </p>

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">4. Advertising (Google AdSense)</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          The service is free and supported by advertising. Our Google AdSense publisher ID is{" "}
          <b className="whitespace-nowrap">ca-pub-1943227176261432</b>, and the site-ownership script is included in the head of every page. Where ads
          are shown:
        </p>
        <ul className="mt-2 space-y-2 pl-4 text-[13.5px] leading-[1.65] text-ink2">
          <li>
            Third-party vendors, including Google, may use cookies to serve ads based on your prior visits to this and
            other websites.
          </li>
          <li>
            Google’s use of advertising cookies enables it and its partners to serve ads to you based on your visit to
            this site and/or other sites on the internet.
          </li>
          <li>
            You can opt out of personalised advertising in{" "}
            <a href="https://www.google.com/settings/ads" className="text-sky underline underline-offset-2" rel="noopener">
              Google Ads Settings
            </a>
            , and manage third-party vendor cookies at{" "}
            <a href="https://www.aboutads.info/choices/" className="text-sky underline underline-offset-2" rel="noopener">
              aboutads.info
            </a>
            .
          </li>
          <li>
            Authorised sellers are listed publicly in <a href="/ads.txt" className="text-sky underline underline-offset-2">/ads.txt</a>.
          </li>
        </ul>

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">5. Weather data</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          Rainy-day counts follow the WMO Climate Normals 1991–2020 (days with ≥1 mm, submitted by national weather
          services and distributed by NOAA NCEI); the week-to-week shape, temperature and humidity are weekly averages
          of NASA POWER daily observations from 2016–2025. These are long-term normals, not forecasts, so an actual
          travel day can differ. Both sources are public data and are credited per the WMO Unified Data Policy.
          WhereSunny is an independent project and is not affiliated with WMO, NOAA or NASA.
        </p>

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">6. Children</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          The service is not directed to children under 13, and we do not knowingly collect their personal information.
        </p>

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">7. Your choices</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          You can block or delete cookies in your browser settings, and clearing site data also clears the saved
          settings. Advertising cookies can be turned off separately in Google Ads Settings.
        </p>

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">8. Contact</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          Questions about privacy or the data:{" "}
          <a href="mailto:todayoung2022@gmail.com" className="text-sky underline underline-offset-2">
            todayoung2022@gmail.com
          </a>
          .
        </p>

        <h2 className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">9. Changes</h2>
        <p className="mt-2 text-[13.5px] leading-[1.65] text-ink2">
          If this policy changes, the new version and effective date appear on this page.
        </p>

        <div className="mt-8 flex gap-4 text-[12.5px] font-semibold">
          <a href="/about" className="text-sky">
            About
          </a>
          <a href="/ko/privacy" className="text-sky">
            한국어
          </a>
        </div>
      </div>
    </div>
  );
}
