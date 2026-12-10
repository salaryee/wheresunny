import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About WhereSunny",
  description:
    "How WhereSunny builds 52 weekly weather normals for 250 destinations from 10 years of NASA POWER data, what the 100-point weather fit score means, and what we do not collect.",
  alternates: { canonical: "/about", languages: { en: "/about", ko: "/ko/about" } },
};

export default function About() {
  return (
    <div className="page-bg min-h-screen">
      <div className="mx-auto w-full max-w-screen px-5 pb-14">
        <header className="flex h-[54px] items-center">
          <a href="/" className="flex items-center gap-[7px] text-ink no-underline">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="12" r="4.5" fill="#F7A11A" />
              <g stroke="#F7A11A" strokeWidth="2.1" strokeLinecap="round">
                <path d="M12 2.4v2.3M12 19.3v2.3M2.4 12h2.3M19.3 12h2.3M5.2 5.2l1.7 1.7M17.1 17.1l1.7 1.7M18.8 5.2l-1.7 1.7M6.9 17.1l-1.7 1.7" />
              </g>
            </svg>
            <span className="text-[16.5px] font-[780] tracking-[-0.035em]">
              Where<em className="not-italic text-[#E8900C]">Sunny</em>
            </span>
          </a>
        </header>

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
            <code className="text-[12px]">RH2M</code> — for 10 complete years (2016–2025), 250 destinations.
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
            <b>Weather fit (out of 100):</b> 60% dryness + 27% temperature comfort (best around 23.5°C, falls away
            toward cold and heat) + 13% humidity comfort (penalised above 55% RH). We lead with the state, then the
            number — 85+ ☀️ Ideal, 70–84 🌤️ Mostly clear, 50–69 ⛅ Mixed skies, under 50 🌧️ Rainy.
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
          <a href="mailto:contact@wheresunny.app" className="font-semibold text-sky underline underline-offset-2">
            contact@wheresunny.app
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
