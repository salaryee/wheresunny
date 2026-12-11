import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "About WhereSunny",
  description:
    "How WhereSunny builds 52 weekly weather normals for 246 destinations from 10 years of NASA POWER data, what the 100-point weather fit score means, and what we do not collect.",
  alternates: { canonical: "/about", languages: { en: "/about", ko: "/ko/about" } },
};

export default function About() {
  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-screen px-5 pb-14">
        <SiteHeader lang="en" />

        <h1 className="mt-4 text-[28px] font-[770] leading-[1.15] tracking-[-0.038em]">Weekly weather, not monthly averages</h1>
        <p className="mt-3 text-[13.5px] leading-[1.6] text-ink2">
          Weather sites tell you “October averages 21°C”. But the first week of October and the fourth week of October
          can be completely different trips. WhereSunny splits the year into 52 weeks so you can pick the exact week the
          rain stops — before peak season crowds arrive.
        </p>

        <h2 id="data" className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">
          Data &amp; method
        </h2>
        <ul className="mt-2 space-y-2 pl-4 text-[13px] leading-[1.6] text-ink2">
          <li>
            <b>Source:</b> NASA POWER daily point API — <code className="text-[12px]">T2M_MAX</code>,{" "}
            <code className="text-[12px]">T2M_MIN</code>, <code className="text-[12px]">PRECTOTCORR</code>,{" "}
            <code className="text-[12px]">RH2M</code> — for 10 complete years (2016–2025), 246 destinations.
          </li>
          <li>
            <b>Weeks:</b> week 1 = Jan 1–7, week 52 = Dec 24–31. Every weekly value is the average of ~70 days (10
            years × 7 days).
          </li>
          <li>
            <b>Rainy days:</b> the share of days with at least 1.0 mm of precipitation, multiplied by 7 — “how many of
            your seven days are likely rained out”. On screen we say it plainly (“~1 of 7 days”), never decimals.
          </li>
          <li>
            <b>The four grades read the sky:</b> a week is graded by how many of its 7 days are likely rainy — up to 1
            ☀️ Ideal, up to 2 🌤️ Mostly clear, up to 3.5 ⛅ Mixed skies, more 🌧️ Rainy. A week whose high is 36°C+ or
            under 5°C is capped at 🌤️, so an extreme week is never sold as the clearest sky.
          </li>
          <li>
            <b>Weather fit (out of 100):</b> 60% dryness + 27% temperature comfort (best around 23.5°C, falls away
            toward cold and heat) + 13% humidity comfort (penalised above 55% RH). It ranks weeks and reads as “84/100”
            next to the grade.
          </li>
          <li>
            <b>3-week smoothing:</b> each week’s rain, temperature and humidity are blended with the weeks either side
            (0.25 · previous + 0.50 · week + 0.25 · next, wrapping at New Year). Over 2016–2025 it tracked the following
            years better than the unsmoothed 10-year mean in 225 of 246 cities.
          </li>
          <li>
            <b>The clearest 2 weeks:</b> the two-week window whose weaker week has the highest grade, with the
            weather-fit score breaking ties — so the answer on top never contradicts the colours in the grid.
          </li>
          <li>
            <b>Peak and off season:</b> each country’s 12 monthly arrival indexes (TourismAPI, 100 = an average month).
            110 and up is peak season, 90 and below is quiet. It counts international arrivals, not airfares, so prices
            can move differently; countries the index does not cover show no season.
          </li>
          <li>
            <b>“Where everyone goes”:</b> the home shortlist is 240 representative leisure destinations chosen ahead
            of time, not a ranking of all 246. Order is how widely known the place is, plus or minus 0.15 for that
            month’s arrival index — so Paris in its quiet month can sit below a similar city at its peak, but an
            unknown name never climbs above a famous one. Countries without arrivals data show “popular pick” and no
            season claim.
          </li>
          <li>
            <b>Shoulder season:</b> the first and last three weeks of the year’s dry window (weeks with ≤2 rainy days)
            — still clear, but before the crowds and prices of peak season. We use it to suggest a quieter alternative
            week.
          </li>
          <li>
            <b>Grid note:</b> NASA POWER is a 0.5° × 0.625° grid (~55 × 69 km), so neighbouring resorts can share a
            cell. We treat it as regional weather, not a hyper-local forecast.
          </li>
        </ul>

        <h2 id="privacy" className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">
          Privacy
        </h2>
        <p className="mt-2 text-[13px] leading-[1.6] text-ink2">
          No accounts, no sign-up, no cookies, no analytics profiles. The only things stored are °C/°F and your departure
          city, kept in your own browser’s local storage. Ads, where shown, are clearly labelled.
        </p>

        <h2 id="contact" className="mt-8 text-[18px] font-[730] tracking-[-0.025em]">
          Contact
        </h2>
        <p className="mt-2 text-[13px] leading-[1.65] text-ink2">
          Questions about the service, a data correction, or partnership:{" "}
          <a href="mailto:todayoung2022@gmail.com" className="font-semibold text-sky underline underline-offset-2">
            todayoung2022@gmail.com
          </a>
          . We usually reply within 2–3 days.
        </p>

        <p className="mt-8 text-[12.5px] font-semibold text-[#475569]">
          Data: NASA POWER (public domain). WhereSunny is an independent project — not affiliated with NASA.
        </p>

        <div className="mt-4 flex gap-4 text-[12.5px] font-semibold">
          <a href="/privacy" className="text-sky">
            Privacy Policy
          </a>
          <a href="/ko/about" className="text-sky">
            한국어로 보기 →
          </a>
        </div>
      </div>
    </div>
  );
}
