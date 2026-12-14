import type { Metadata } from "next";
import { DocPage, DocSection, InLink, OutLink, P, UL } from "@/components/DocPage";

export const metadata = {
  title: "Privacy Policy",
  description:
    "What WhereSunny stores: an IP-based departure estimate that is never saved, the temperature unit in local storage, a session list of cities already counted, Vercel Analytics and Google Analytics 4 (G-HT3F8VQVTD), and Google AdSense (ca-pub-1943227176261432) personalised-advertising cookies.",
  alternates: { canonical: "/privacy", languages: { en: "/privacy", ko: "/ko/privacy", "x-default": "/privacy" } },
};

export default function Privacy() {
  return (
    <DocPage
      lang="en"
      title="Privacy Policy"
      lede="WhereSunny (“the service”, wheresunny.app) is a free guide to weekly travel weather. This page explains what the service reads, what it stores in your browser, which outside services it uses, and what you can choose."
      meta="Effective December 13, 2026"
    >
      <DocSection id="accounts" title="1. No accounts, no personal details">
        <P>
          There is no sign-up. We do not ask for your name, email or phone number, and we do not create an account for you.
          Showing a week’s weather needs only a destination and a week of the year.
        </P>
      </DocSection>

      <DocSection id="ip" title="2. Your departure city is estimated from the connection — and not stored">
        <P>
          When a page opens, the service reads the country and city that our host (Vercel) derives from the request’s IP
          address, through the request headers it attaches. That value is used once, in the moment of the request, to:
        </P>
        <UL>
          <li>preselect a departure city for the temperature comparison,</li>
          <li>preselect a temperature unit (°C for Korea and most countries, °F for the United States),</li>
          <li>send a reader in Korea to the Korean page.</li>
        </UL>
        <P>
          The IP address itself is not stored, logged by us, or shared. No departure city is written to your browser — the
          old <b>ws-from</b> key that earlier versions kept is deleted when a page loads.
        </P>
      </DocSection>

      <DocSection id="browser" title="3. What stays in your browser">
        <P>Three small values live on your device and never leave it:</P>
        <UL>
          <li>
            <b>Temperature unit</b> — <b>localStorage</b>, key <b>ws-unit</b> (“c” or “f”). Remembered after you tap the
            °C/°F switch, so the next visit opens in the unit you chose.
          </li>
          <li>
            <b>Language choice</b> — <b>localStorage</b> key <b>ws-lang</b> plus a <b>ws-lang</b> cookie (one year, same
            site) set when you tap KO or EN, so the IP-based Korean redirect does not override the language you picked.
          </li>
          <li>
            <b>Cities already counted in this visit</b> — <b>sessionStorage</b>, key <b>ws-city-seen</b>: the slugs of city
            pages you have already opened in this tab, so reloading a page does not count the same reading twice in the
            “most viewed destinations” row. It ends when the tab closes and holds no other information.
          </li>
        </UL>
        <P>
          Clearing your browser data removes all of them; in a private window the service works the same and simply cannot
          remember them.
        </P>
      </DocSection>

      <DocSection id="analytics" title="4. Usage statistics (Vercel Analytics and Google Analytics 4)">
        <P>
          <b>Vercel Analytics</b> shows which pages are opened. It runs without cookies and reports aggregate page views and
          coarse country-level information; it does not identify individual visitors or build profiles.
        </P>
        <P>
          <b>Google Analytics 4</b> (measurement ID <b className="whitespace-nowrap">G-HT3F8VQVTD</b>) shows which pages and
          destinations are read, where a visit goes next, and roughly which country and device type it came from. GA4 sets
          its own cookies on this site (names beginning <b>_ga</b>) and sends the page address, the measurement ID and a
          random client identifier to Google. It is not sent your name or account details, because the site has no accounts.
          You can block these cookies in your browser, or refuse them with{" "}
          <OutLink href="https://tools.google.com/dlpage/gaoptout">Google’s Analytics opt-out add-on</OutLink>.
        </P>
      </DocSection>

      <DocSection id="ads" title="5. Advertising (Google AdSense)">
        <P>
          The service is free and supported by advertising. Our Google AdSense publisher ID is{" "}
          <b className="whitespace-nowrap">ca-pub-1943227176261432</b>, and the site-ownership script is included in the head
          of every page. Where ads are shown:
        </P>
        <UL>
          <li>
            Third-party vendors, including Google, use cookies to serve ads based on your prior visits to this and other
            websites — this is personalised advertising.
          </li>
          <li>
            Google’s use of advertising cookies enables it and its partners to serve ads to you based on your visit to this
            site and/or other sites on the internet.
          </li>
          <li>
            You can turn off personalised advertising in{" "}
            <OutLink href="https://adssettings.google.com">Google Ads Settings</OutLink>, and manage third-party vendor
            cookies at <OutLink href="https://www.aboutads.info">www.aboutads.info</OutLink>.
          </li>
          <li>
            Authorised sellers are listed publicly in <InLink href="/ads.txt">/ads.txt</InLink>.
          </li>
        </UL>
      </DocSection>

      <DocSection id="weather" title="6. Weather data">
        <P>
          Rainy-day counts follow the WMO Climate Normals 1991–2020 (days with ≥ 1 mm, submitted by national weather services
          and distributed by NOAA NCEI); week-to-week shape, temperature and humidity are weekly averages of NASA POWER
          daily observations from 2016–2025. These are long-term normals, not forecasts. Both sources are public data and
          are credited per the WMO Unified Data Policy — the sources and method are on the{" "}
          <InLink href="/data">data page</InLink>. WhereSunny is an independent project and is not affiliated with WMO, NOAA
          or NASA.
        </P>
      </DocSection>

      <DocSection id="children" title="7. Children">
        <P>
          The service is not directed to children under 13, and we do not knowingly collect their personal information.
        </P>
      </DocSection>

      <DocSection id="choices" title="8. Your choices">
        <UL>
          <li>Block or delete cookies in your browser settings; clearing site data also clears the saved unit and language.</li>
          <li>Set your browser to refuse the <b>_ga</b> cookies, or use the Analytics opt-out add-on above.</li>
          <li>Turn off personalised advertising in Google Ads Settings or through www.aboutads.info.</li>
          <li>Use a private window: the IP-based departure is still estimated, but nothing is kept after the tab closes.</li>
        </UL>
      </DocSection>

      <DocSection id="contact" title="9. Contact">
        <P>
          Questions about privacy or the data:{" "}
          <a href="mailto:wheresunnyapp@gmail.com" className="font-semibold text-sky underline underline-offset-2">
            wheresunnyapp@gmail.com
          </a>
          .
        </P>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] font-semibold">
          <InLink href="/about">About</InLink>
          <InLink href="/data">Data &amp; sources</InLink>
          <InLink href="/ko/privacy">한국어</InLink>
        </div>
      </DocSection>

      <DocSection id="changes" title="10. Changes">
        <P>
          If this policy changes, the new version and effective date appear on this page. Material changes are also announced
          on the service.
        </P>
      </DocSection>
    </DocPage>
  );
}
