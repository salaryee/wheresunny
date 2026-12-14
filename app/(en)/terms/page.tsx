import type { Metadata } from "next";
import { DocCard, DocPage, DocSection, InLink, P, UL } from "@/components/DocPage";
import { baseMetadata, ogImage } from "@/lib/metadata";

const TITLE = "Terms of Use";
const DESC =
  "The terms for using WhereSunny: what the service does, how the 2016–2025 NASA POWER and 1991–2020 WMO normals may be used, why a weekly climate normal is not a forecast and cannot guarantee a trip, copyright in the text, grades, design and photographs, third-party links and Google AdSense, and how changes are announced.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: "/terms", languages: { en: "/terms", ko: "/ko/terms", "x-default": "/terms" } },
  openGraph: {
    ...baseMetadata.openGraph,
    title: TITLE,
    description: DESC,
    url: "/terms",
    images: [{ url: ogImage("lang=en"), width: 1200, height: 630, alt: "WhereSunny" }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: [ogImage("lang=en")] },
};

export default function Terms() {
  return (
    <DocPage
      lang="en"
      title="Terms of Use"
      lede="WhereSunny (“the service”, wheresunny.app) is a free guide to weekly travel weather. These terms say what the service offers, what its numbers can and cannot promise, what you may do with the pages, and what applies when you write to us."
      meta="Effective December 13, 2026"
    >
      <DocSection id="service" title="1. What the service is">
        <P>
          The service shows, for each destination it covers, how the weather in a given week of the year has usually behaved:
          rainy days a week, how much rain, daytime and night-time temperature, humidity, and a grade that says whether the week
          reads as clear, mixed or wet. There is no sign-up, no account and no charge, and the pages work without any personal
          detail from you.
        </P>
        <P>
          WhereSunny is an independent project. It is not a travel agency, tour operator, booking platform or weather forecaster,
          and it is not affiliated with, endorsed by, or acting for WMO, NOAA, NASA or any national weather service. Nothing on
          this site is a booking, a contract of carriage, or advice given on behalf of anyone else.
        </P>
      </DocSection>

      <DocSection id="use" title="2. Using the service">
        <P>You may read, link to and share these pages freely. When you use the service, please do not:</P>
        <UL>
          <li>
            copy the site wholesale — a mirror, a full dataset dump, or a re-publication of the pages under another name;
          </li>
          <li>
            run bulk automated requests that put the site or the data sources behind it under load, or attempt to bypass a rate,
            cache or access limit;
          </li>
          <li>interfere with the pages, inject code, or try to reach parts of the service that are not public;</li>
          <li>present the service, its name or its sun mark as your own, or imply that we endorse your product.</li>
        </UL>
        <P>
          Short quotation with a credit and a link back is welcome — that is how a weather guide is useful. If you want to reuse
          more than a paragraph, or use the weekly figures in a product, ask first:{" "}
          <a href="mailto:wheresunnyapp@gmail.com" className="font-semibold text-sky underline underline-offset-2">
            wheresunnyapp@gmail.com
          </a>
          .
        </P>
      </DocSection>

      <DocSection id="data" title="3. Weather data — what it says, and what it does not">
        <DocCard className="space-y-2">
          <P>
            <b>These figures are climate history, not a forecast.</b> The rainy-day counts and week-to-week shape on this site are
            averages of NASA POWER daily observations from 2016–2025, and the rainy-day normals are WMO Climate Normals
            1991–2020 (days with ≥ 1 mm). They describe what a week has usually looked like over those years and are meant as a
            planning reference when you choose travel dates.
          </P>
          <P>
            They are not a live weather forecast, and they cannot tell you what the weather will be on a specific day of a
            specific year. Storms, typhoons, heatwaves, an unusually early or late monsoon, and any other weather anomaly can
            change a week completely, and a week graded clear can still bring rain.
          </P>
          <P>
            <b>
              We make no guarantee — legal or otherwise — about the weather you will meet or about the outcome of a trip planned
              with this site.
            </b>{" "}
            Before you book, travel, or make a decision where weather matters for safety, check the current forecast and any
            warnings from the national weather service of the country you are going to. Please do not rely on this site for
            decisions about safety at sea, mountain or aviation conditions, or health.
          </P>
        </DocCard>
        <P>
          The sources, the method and the grade boundaries are set out on the <InLink href="/data">data page</InLink>. Where a
          figure looks wrong, tell us and it will be checked against the same source data — see{" "}
          <InLink href="/contact">contact</InLink>.
        </P>
      </DocSection>

      <DocSection id="copyright" title="4. Text, data, design and photographs">
        <P>
          The writing, layout, grading system, the weekly aggregation and the design of this site belong to WhereSunny. Quoting a
          short passage with a link is fine; copying the pages, the interface or the aggregated weekly dataset is not.
        </P>
        <P>
          The underlying measurements are public: NASA POWER daily data (2016–2025) and WMO Climate Normals (1991–2020), used and
          credited under their own terms and the WMO Unified Data Policy. Those datasets remain the property of their providers,
          and nothing here gives you rights over them beyond what their own licences allow.
        </P>
        <P>
          Destination photographs come from Wikimedia Commons and similar sources under their own licences (public domain, CC0 or
          CC BY / CC BY-SA with the photographer named). The credits list, photographer by photographer, is in the{" "}
          <InLink href="/about">about page</InLink>. If you believe a photograph is credited wrongly or should not be here, write
          to us and it will be corrected or removed.
        </P>
      </DocSection>

      <DocSection id="ads" title="5. Third-party sites and advertising">
        <P>
          The service is free and supported by advertising through Google AdSense (publisher{" "}
          <b className="whitespace-nowrap">ca-pub-1943227176261432</b>). Ads are chosen and served by Google and its partners,
          not by us; we do not select individual advertisers or see who clicks. What those services store, and how to turn off
          personalised advertising, is described in the <InLink href="/privacy">privacy policy</InLink>.
        </P>
        <P>
          Some pages link to other sites — a weather service, a data provider, a licence text. Those sites are not ours: their
          content, terms and privacy practices are their own, and a link is not an endorsement of everything on the other side.
        </P>
      </DocSection>

      <DocSection id="availability" title="6. Availability and changes">
        <P>
          The service is offered as it is. Pages may be changed, moved or withdrawn — a destination may be added when its data
          becomes reliable enough, or removed when it does not — and the site may be unavailable for maintenance or because a
          host or data source fails. We do not promise uninterrupted availability, and there is no subscription to compensate.
        </P>
        <P>
          These terms may change. The version in force and its effective date are always on this page; a material change is also
          noted on the site. Continuing to use the service after a new version is posted means the new version applies.
        </P>
      </DocSection>

      <DocSection id="liability" title="7. Liability">
        <P>
          The service is provided for information and planning. To the extent permitted by law, WhereSunny is not liable for loss
          or expense arising from a decision made with the information here — a booked trip, a missed booking, a change of dates,
          or weather that differed from the normals shown. This does not limit liability that cannot be limited by law, including
          liability for intent or gross negligence, and it does not affect the rights you have as a consumer under the law of
          your own country.
        </P>
      </DocSection>

      <DocSection id="law" title="8. Governing law">
        <P>
          These terms are governed by the laws of the Republic of Korea. If you use the service as a consumer resident elsewhere,
          nothing here takes away the protection of the mandatory consumer rules of the country you live in.
        </P>
      </DocSection>

      <DocSection id="contact" title="9. Contact">
        <P>
          Questions about these terms:{" "}
          <a href="mailto:wheresunnyapp@gmail.com" className="font-semibold text-sky underline underline-offset-2">
            wheresunnyapp@gmail.com
          </a>
          . Data corrections, suggestions and business questions have their own page: <InLink href="/contact">contact</InLink>.
        </P>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] font-semibold">
          <InLink href="/about">About</InLink>
          <InLink href="/data">Data &amp; sources</InLink>
          <InLink href="/privacy">Privacy</InLink>
          <InLink href="/contact">Contact</InLink>
          <InLink href="/ko/terms">한국어</InLink>
        </div>
      </DocSection>
    </DocPage>
  );
}
