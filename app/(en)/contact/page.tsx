import type { Metadata } from "next";
import { DocCard, DocPage, DocSection, InLink, P, UL } from "@/components/DocPage";
import { baseMetadata, ogImage } from "@/lib/metadata";

const TITLE = "Contact — data corrections, questions, partnerships";
const DESC =
  "How to reach WhereSunny: the one inbox that answers data corrections (a city, a week, a figure that looks wrong), questions about using the site and suggestions, and partnership or advertising enquiries. Write in English or Korean.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: "/contact", languages: { en: "/contact", ko: "/ko/contact", "x-default": "/contact" } },
  openGraph: {
    ...baseMetadata.openGraph,
    title: TITLE,
    description: DESC,
    url: "/contact",
    images: [{ url: ogImage("lang=en"), width: 1200, height: 630, alt: "WhereSunny" }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: [ogImage("lang=en")] },
};

const EMAIL = "wheresunnyapp@gmail.com";

export default function Contact() {
  return (
    <DocPage
      lang="en"
      title="Contact"
      lede="One inbox answers everything. Write in English or Korean, and say which page you were looking at — a reply is quicker when the page and the number are already in the message."
      meta="Answers usually within 2–3 working days"
    >
      <DocCard className="mt-1">
        <p className="m-0 text-[13px] font-semibold leading-[1.6] text-[#5A6678]">Email</p>
        <a
          href={`mailto:${EMAIL}`}
          className="mt-1 block text-[19px] font-extrabold leading-[1.3] tracking-[-0.03em] text-sky underline underline-offset-2 sm:text-[21px]"
        >
          {EMAIL}
        </a>
        <p className="m-0 mt-[6px] text-[12.5px] font-medium leading-[1.6] text-[#475569] [word-break:keep-all]">
          There is no phone line and no postal address — email is the only channel, so that every question and its answer stay in
          one thread. We read every message; a correction that needs a data check can take a little longer than a question.
        </p>
      </DocCard>

      <DocSection id="data" title="1. Data reports and corrections">
        <P>
          If a destination, a week or a figure looks wrong, tell us and it will be checked against the source data. This is the
          most useful mail you can send: the weekly figures are averages of NASA POWER daily observations (2016–2025) and WMO
          Climate Normals (1991–2020), and a mismatch between a page and those numbers is something we can fix.
        </P>
        <P>What makes a report quick to act on:</P>
        <UL>
          <li>
            <b>The page</b> — its address (<b>/city/da-nang</b>, <b>/ko/month/2</b>, <b>/compare/…</b>) or the city and week, such as
            “Da Nang, week 20”.
          </li>
          <li>
            <b>What you see</b> — the number or sentence on the page, for example “3 rainy days a week” or “almost no rain”, and
            the rain, temperature or grade it disagrees with.
          </li>
          <li>
            <b>What you would expect instead</b>, and where that comes from — your own experience in that place, or a station
            figure from a national weather service.
          </li>
          <li>A screenshot, if the problem is the screen rather than the number.</li>
        </UL>
        <P>
          Mistakes that are ours — a typo, a name in the wrong script, a broken link, a city filed under the wrong country or
          region — are fixed as soon as we can. Where the data itself is the limit (a 55 × 69 km NASA grid flattens the
          difference between two nearby coasts, for instance), we say so rather than quietly changing the number; how that is
          handled is described on the <InLink href="/data">data page</InLink>.
        </P>
      </DocSection>

      <DocSection id="service" title="2. Using the service, and suggestions">
        <P>
          Write if a page does not work, if something reads confusingly, or if there is a week, a chart or a comparison you wish
          existed. Send the device and browser when it is a screen problem (for example “iPhone 13, Safari, the 52-week grid
          scrolls sideways”), because the layout is checked at 390 px and 360 px on a phone and that detail says where it broke.
        </P>
        <UL>
          <li>The site has no accounts, so there is no password to reset and nothing to sign in to.</li>
          <li>
            Questions about what the site stores and what it does not are answered in the{" "}
            <InLink href="/privacy">privacy policy</InLink> — short answer: no account, no name, no email, and the departure city
            estimated from a connection is never saved.
          </li>
          <li>
            Why the year is split into 52 weeks instead of monthly averages is explained on the{" "}
            <InLink href="/about">about page</InLink>.
          </li>
        </UL>
        <P>
          A suggestion that would make you come back is the one worth sending. Where a request is about a whole category — more
          cities in one region, a month view for a country, another language — say which one you are missing and what you would
          use it for; that is how the next version gets chosen.
        </P>
      </DocSection>

      <DocSection id="business" title="3. Partnerships, business and advertising">
        <P>For anything on the business side, the same address, ideally with “business” in the subject line:</P>
        <UL>
          <li>
            <b>Advertising and sponsorship</b> — WhereSunny carries Google AdSense, and enquiries about a direct placement,
            sponsorship or a campaign on the site are welcome.
          </li>
          <li>
            <b>Data and content</b> — using the weekly figures or a comparison in an article, an app or a travel product, or
            licensing a slice of the dataset. Short quotation with credit is free; anything larger is a conversation.
          </li>
          <li>
            <b>Media and press</b> — the method, the sources and the grade boundaries can be explained, and figures can be
            supplied with their caveats attached.
          </li>
          <li>
            <b>Translation and local editions</b> — the site currently runs in English and Korean; other languages are being
            considered.
          </li>
        </UL>
        <P>
          Please include the company or publication, what you have in mind, and a rough timeline. A proposal that names the pages
          or the data it needs gets a real answer instead of a form reply.
        </P>
      </DocSection>

      <DocSection id="elsewhere" title="4. What is already written down">
        <P>
          Most questions have an answer on a page already, and those pages are shorter than a mail thread:
        </P>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] font-semibold">
          <InLink href="/about">About — why 52 weeks</InLink>
          <InLink href="/data">Data &amp; sources</InLink>
          <InLink href="/privacy">Privacy</InLink>
          <InLink href="/terms">Terms of use</InLink>
          <InLink href="/ko/contact">한국어</InLink>
        </div>
        <P className="mt-1">
          WhereSunny is an independent project and is not affiliated with WMO, NOAA, NASA or any national weather service. Data
          questions about those agencies&apos; own figures belong with them; questions about how this site used them belong here.
        </P>
      </DocSection>
    </DocPage>
  );
}
