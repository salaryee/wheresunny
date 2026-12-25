#!/usr/bin/env node
/**
 * Logic check for lib/city-insights.ts ('실질 판단 근거') — runs the *same* compiled
 * functions the pages use, against the real data/weekly.json:
 *
 *   1. 239 cities · KO/EN: rule output is 0–2 sentences, KO and EN agree in count
 *   2. firing rate per rule (rule 1 / rule 2 / both / none) + every driver class
 *      (heat ≥ 32 °C · cold ≤ 10 °C · humidity ≥ 75 %) represented
 *   3. Korean particles in every generated sentence: month labels (`3~4월은`,
 *      `12~1월보다`, `9월(주 4.3일)과 …은`) and compare city names (`…이/가 맞아요`)
 *   4. no `NASA POWER` (or any source name other than the 10-year averages) in a sentence
 *   5. the four brief exemplars, verbatim (Bangkok KO/EN · Guam vs Marseille w10 KO/EN)
 *   6. compare coverage over all 28,441 pairs at a sample of weeks, and the two-city
 *      spans are always the exact `cityConclusion().span` strings
 *
 * Usage: node scripts/verify_data_insights.mjs   (exit 1 on any failure)
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = mkdtempSync(path.join(tmpdir(), "ws-insights-"));

try {
  execFileSync(
    path.join(ROOT, "node_modules/.bin/tsc"),
    [
      ...readdirSync(path.join(ROOT, "lib"))
        .filter((f) => f.endsWith(".ts"))
        .map((f) => path.join("lib", f)),
      "--outDir", OUT,
      "--module", "commonjs",
      "--target", "es2020",
      "--moduleResolution", "node",
      "--skipLibCheck",
      "--esModuleInterop",
      "--noEmitOnError", "false",
    ],
    { cwd: ROOT, stdio: "pipe" }
  );
} catch (e) {
  if (!readdirSync(OUT).includes("city-insights.js")) throw e;
}
for (const f of readdirSync(OUT)) {
  if (!f.endsWith(".js")) continue;
  const p = path.join(OUT, f);
  writeFileSync(
    p,
    readFileSync(p, "utf8")
      .replaceAll('require("@/lib/', 'require("./')
      .replaceAll('require("@/data/', `require("${path.join(ROOT, "data")}/`)
  );
}

const { cityInsights, compareInsights, monthlyStats } = await import(path.join(OUT, "city-insights.js"));
const { cityConclusion } = await import(path.join(OUT, "conclusion.js"));
const weekly = JSON.parse(readFileSync(path.join(ROOT, "data/weekly.json"), "utf8"));
const cities = weekly.cities;
const bySlug = new Map(cities.map((c) => [c.slug, c]));

const fails = [];
const ok = (name, cond, detail = "") => {
  if (!cond) fails.push({ name, detail });
  console.log((cond ? "PASS " : "FAIL ") + name + (cond || !detail ? "" : "  :: " + detail));
};

// ------------------------------------------------------------ 1–4. every city
const hist = { 0: 0, 1: 0, 2: 0 };
const rule1 = { cities: 0, heat: 0, cold: 0, humid: 0 };
const rule2 = { cities: 0, capped20: 0 };
const examples = { heat: [], cold: [], humid: [], gap: [], gapUnder20: [] };
const allKo = [];
const allEn = [];
const josaBad = [];
/** 3~4월은 / 12~1월보다 / 9월(주 4.3일)과 …은 → 월(ㄹ 받침) takes 은 · 이 · 과 · 로 */
const monthParticle = /(\d{1,2}(?:~\d{1,2})?월)(은|는|이|가|과|와|으로|로)/g;
/** `9월(주 4.3일)과 …은` — the particle is written after the parenthetical, still on the month */
const gapParticle = /(\d{1,2}월)\(주 [\d.]+일\)(과|와|은|는)/g;
const wantMonth = { 은: "은", 는: "은", 이: "이", 가: "이", 과: "과", 와: "과", 으로: "로", 로: "로" };

for (const c of cities) {
  const ko = cityInsights(c, "ko");
  const en = cityInsights(c, "en");
  if (ko.length > 2 || en.length > 2) fails.push({ name: `max 2 lines ${c.slug}`, detail: JSON.stringify({ ko, en }) });
  if (ko.length !== en.length) fails.push({ name: `ko/en count ${c.slug}`, detail: JSON.stringify({ ko, en }) });
  hist[ko.length] = (hist[ko.length] || 0) + 1;
  for (const s of ko) allKo.push({ slug: c.slug, s });
  for (const s of en) allEn.push({ slug: c.slug, s });

  const r1 = ko.find((s) => s.includes("적지만"));
  const r2 = ko.find((s) => s.includes("차이 나요"));
  if (r1) {
    rule1.cities++;
    if (r1.includes("습도가")) {
      rule1.humid++;
      if (examples.humid.length < 3) examples.humid.push(`${c.ko}: ${r1}`);
    } else {
      const t = Number((/낮 기온이 (-?\d+)°C/.exec(r1) || [])[1]);
      if (t >= 32) {
        rule1.heat++;
        if (examples.heat.length < 3) examples.heat.push(`${c.ko}: ${r1}`);
      } else {
        rule1.cold++;
        if (examples.cold.length < 3) examples.cold.push(`${c.ko}: ${r1}`);
      }
    }
  }
  if (r2) {
    rule2.cities++;
    if (r2.includes("20배 이상")) rule2.capped20++;
    if (examples.gap.length < 3) examples.gap.push(`${c.ko}: ${r2}`);
    if (!r2.includes("20배 이상") && examples.gapUnder20.length < 3) examples.gapUnder20.push(`${c.ko}: ${r2}`);
  }
}

ok("239 cities: every city prints 0, 1 or 2 lines (max 2)", hist[0] + hist[1] + hist[2] === cities.length && !fails.some((f) => f.name.startsWith("max 2")));
ok("KO and EN print the same number of lines for every city", !fails.some((f) => f.name.startsWith("ko/en")));
ok("all three rule-1 drivers appear (heat · cold · humidity)", rule1.heat > 0 && rule1.cold > 0 && rule1.humid > 0, JSON.stringify(rule1));
ok("rule-2 sentence exists both capped (≥20×) and uncapped", rule2.capped20 > 0 && examples.gapUnder20.length > 0, JSON.stringify(rule2));

// Korean particles on month labels (all 12 months end in 월 → ㄹ 받침)
let checked = 0;
let gapChecked = 0;
for (const { slug, s } of allKo) {
  for (const m of s.matchAll(monthParticle)) {
    checked++;
    const got = m[2];
    if (got !== wantMonth[got]) josaBad.push({ slug, s, got, want: wantMonth[got] });
  }
  for (const m of s.matchAll(gapParticle)) {
    gapChecked++;
    const got = m[2];
    if (got !== wantMonth[got]) josaBad.push({ slug, s, got, want: wantMonth[got] });
  }
}
ok(`KO gap-sentence particles in ${gapChecked} occurrences valid (과·은 after 월)`, gapChecked > 0 && josaBad.length === 0, JSON.stringify(josaBad.slice(0, 3)));
ok(`KO month particles in ${checked} occurrences valid (은·이·과·로 after 월)`, checked > 0 && josaBad.length === 0, JSON.stringify(josaBad.slice(0, 3)));

// no source name other than the 10-year averages; EN has no Korean; KO has no NASA
const banned = /NASA|POWER|WMO|NOAA|ERA5|Open-Meteo/i;
const badBanned = [...allKo, ...allEn].filter((x) => banned.test(x.s));
ok("no NASA POWER / WMO / NOAA / ERA5 / Open-Meteo in any sentence", badBanned.length === 0, JSON.stringify(badBanned.slice(0, 3)));
const koInEn = allEn.filter((x) => /[가-힣]/.test(x.s) || /월|낮 /.test(x.s));
ok("EN sentences contain no Korean", koInEn.length === 0, JSON.stringify(koInEn.slice(0, 3)));
ok("KO sentences contain only °C (no °F)", allKo.every((x) => !x.s.includes("°F")));
ok("no sentence prints a 0.0 rain figure (floored to 0.1)", [...allKo, ...allEn].every((x) => !/0\.0일|0\.0–|0\.0~|0\.0 rainy/.test(x.s)), JSON.stringify([...allKo, ...allEn].filter((x) => /0\.0일|0\.0–|0\.0~|0\.0 rainy/.test(x.s)).slice(0, 3)));
ok("EN temperature lines carry both °C and °F", allEn.every((x) => !/highs around/.test(x.s) || (/\d°C \(\d+°F\)/.test(x.s))));

// ------------------------------------------------------------ 5. brief exemplars
const bangkok = bySlug.get("bangkok");
const koB = cityInsights(bangkok, "ko");
const enB = cityInsights(bangkok, "en");
ok(
  "Bangkok KO rule 1 = brief exemplar",
  koB[0] === "3~4월은 비가 주 0.8~1.3일로 적지만, 낮 기온이 37°C 안팎이라 12~1월보다 날씨 점수가 낮아요.",
  koB[0]
);
ok("Bangkok KO rule 2 = brief exemplar", koB[1] === "9월(주 4.3일)과 12월(주 0.2일)은 비 오는 날이 약 20배 이상 차이 나요.", koB[1]);
ok(
  "Bangkok EN rule 1 = brief exemplar",
  enB[0] === "Mar–Apr stays fairly dry (0.8–1.3 rainy days/wk), but highs around 37°C (99°F) keep the weather score below Dec–Jan.",
  enB[0]
);
ok("Bangkok EN rule 2 = brief exemplar", enB[1] === "Sep (4.3 rainy days/wk) sees over 20× more rain days than Dec (0.2/wk).", enB[1]);

const guam = bySlug.get("guam");
const marseille = bySlug.get("marseille");
const gKo = compareInsights(guam, marseille, 10, "ko", "c");
const gEnC = compareInsights(guam, marseille, 10, "en", "c");
const gEnF = compareInsights(guam, marseille, 10, "en", "f");
const gKoSwap = compareInsights(marseille, guam, 10, "ko", "c");
ok(
  "Guam vs Marseille w10 KO rule 1 = brief exemplar",
  gKo[0] === "비 걱정을 줄이려면 마르세유(주 1.3일 vs 2.2일), 따뜻한 휴양 기온을 원하면 괌(낮 28° vs 14°)이 맞아요.",
  gKo[0]
);
ok(
  "Guam vs Marseille w10 KO rule 2 = cityConclusion spans",
  gKo[1] === "두 도시의 최적기가 다르므로(괌 2월 4주 ~ 3월 3주 / 마르세유 9월 4주 ~ 10월 3주), 일정이 유동적이라면 날짜에 맞춰 도시를 고르는 편이 유리해요.",
  gKo[1]
);
ok(
  "Guam vs Marseille w10 EN (unit f) rule 1 = brief exemplar",
  gEnF[0] === "Marseille gets less rain (1.3 vs 2.2 days/wk), while Guam · Tumon is far warmer (high 82° vs 57°).",
  gEnF[0]
);
ok(
  "Guam vs Marseille w10 EN rule 2 = cityConclusion spans",
  gEnF[1] === "Their best seasons differ (Guam · Tumon: Feb W4 – Mar W3 · Marseille: Sep W4 – Oct W3), so pick the city around your travel dates if flexible.",
  gEnF[1]
);
ok("EN unit c prints °C (high 28° vs 14°) and unit f prints °F (high 82° vs 57°)", gEnC[0].includes("(high 28° vs 14°)") && gEnF[0].includes("(high 82° vs 57°)"), gEnC[0]);
ok("swapping A/B keeps the same trade-off sentence (city names, not slot order)", gKoSwap[0] === gKo[0], gKoSwap[0]);
ok("swapping A/B follows the slot order in the season line", gKoSwap[1].includes("(마르세유 9월 4주 ~ 10월 3주 / 괌 2월 4주 ~ 3월 3주)"), gKoSwap[1]);

// spans in the compare sentence are exactly cityConclusion().span (number mismatch = 0)
const spanMismatch = [];
for (const [x, y, w] of [[guam, marseille, 10], [bangkok, bySlug.get("seoul"), 20], [bySlug.get("paris"), bySlug.get("honolulu"), 5], [bySlug.get("tokyo"), bySlug.get("sydney"), 35]]) {
  for (const lang of ["ko", "en"]) {
    const lines = compareInsights(x, y, w, lang, "c");
    const season = lines.find((s) => s.includes("최적기가") || s.includes("best seasons"));
    if (!season) continue;
    const ca = cityConclusion(x, lang), cb = cityConclusion(y, lang);
    if (!season.includes(ca.span) || !season.includes(cb.span)) spanMismatch.push({ x: x.slug, y: y.slug, w, lang, season });
  }
}
ok("compare season line quotes cityConclusion().span verbatim", spanMismatch.length === 0, JSON.stringify(spanMismatch.slice(0, 2)));

// ------------------------------------------------------------ 6. compare coverage (all pairs, sample weeks)
const coverage = {};
const josaCityBad = [];
for (const week of [10, 20, 30, 40]) {
  let withLines = 0, trade = 0, seasons = 0;
  for (let i = 0; i < cities.length; i++) {
    for (let j = i + 1; j < cities.length; j++) {
      const lines = compareInsights(cities[i], cities[j], week, "ko", "c");
      if (!lines.length) continue;
      withLines++;
      if (lines[0]?.includes("비 걱정을 줄이려면")) {
        trade++;
        // `…원하면 NAME(낮 X° vs Y°)이/가 맞아요` — particle must follow NAME's 받침
        const m = /원하면 (.+)\(낮 -?\d+° vs -?\d+°\)(이|가) 맞아요/.exec(lines[0]);
        if (!m) josaCityBad.push(lines[0]);
        else {
          const name = m[1];
          const code = name.trim().slice(-1).charCodeAt(0);
          const batchim = code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 !== 0;
          if (m[2] !== (batchim ? "이" : "가")) josaCityBad.push(`name=${name} got=${m[2]}`);
        }
      }
      if (lines.some((s) => s.includes("최적기가"))) seasons++;
    }
  }
  coverage[week] = { pairs: (cities.length * (cities.length - 1)) / 2, withLines, trade, seasons };
}
ok("compare KO city-name particle (…이/가 맞아요) valid for every trade-off pair", josaCityBad.length === 0, JSON.stringify(josaCityBad.slice(0, 3)));
ok("compare notes fire only on a minority of pairs (trade-off < 15 %)", Object.values(coverage).every((c) => c.trade / c.pairs < 0.15), JSON.stringify(coverage));

// ------------------------------------------------------------ summary
const summary = {
  cities: cities.length,
  cityRules: {
    none: hist[0],
    oneLine: hist[1],
    twoLines: hist[2],
    rule1: rule1,
    rule2: rule2,
    anyPct: Math.round(((hist[1] + hist[2]) / cities.length) * 1000) / 10,
    rule1Pct: Math.round((rule1.cities / cities.length) * 1000) / 10,
    rule2Pct: Math.round((rule2.cities / cities.length) * 1000) / 10,
  },
  examples,
  compareCoverage: coverage,
  josaOccurrencesChecked: checked,
  failures: fails.length,
};
console.log("\n=== SUMMARY ===");
console.log(JSON.stringify(summary, null, 1));
if (fails.length) {
  console.error("\nFAILURES:", JSON.stringify(fails.slice(0, 10), null, 1));
  process.exit(1);
}
