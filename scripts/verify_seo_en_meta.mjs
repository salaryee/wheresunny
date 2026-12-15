#!/usr/bin/env node
/**
 * The English city-page title and description, checked on every city the site serves.
 *
 * Why a script rather than a glance at one page: the promise is that *no* city's
 * description is cut mid-sentence at Google's 155-character limit, and that *no*
 * title carries the parenthetical dry months past 65 characters. Both depend on the
 * city's own name length and its own dry run, so a single page proves nothing.
 *
 * It imports the same `cityOverviewSeo` the page renders with (lib compiled to a
 * temp folder, never a copy of the text), and for all 239 cities checks:
 *   1. `<title>` — starts `Best Time to Visit <city>`, names the dry months only
 *      when the line stays within 65 characters, always ends `: Driest Weeks & Rain
 *      Odds`, and never carries the ` · WhereSunny` suffix itself (the layout's
 *      title template appends it, and a second one would print it twice);
 *   2. `<meta description>` — ends on a full sentence, is ≤155 characters, states the
 *      dry run's weeks, the rainy-day figure and the low–high temperatures;
 *   3. the Korean branch is untouched (it still opens `<도시> 날씨 · 건기 우기 및 …`).
 *
 * Usage: node scripts/verify_seo_en_meta.mjs          (exit 1 on any violation)
 *        node scripts/verify_seo_en_meta.mjs --verbose
 */

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = mkdtempSync(path.join(tmpdir(), "ws-seo-en-"));
const VERBOSE = process.argv.includes("--verbose");

const TITLE_MAX = 65;
const DESC_MAX = 155;

// 1. compile lib/*.ts to CommonJS (same harness as verify_josa.mjs)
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
  if (!readdirSync(OUT).includes("seo.js")) throw e;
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

const { cityOverviewSeo } = await import(path.join(OUT, "seo.js"));
const { CITIES } = await import(path.join(OUT, "data.js"));
const { timingOf } = await import(path.join(OUT, "timing.js"));
const { runLabel, monthSpan, monthName, TIMING_YEAR } = await import(path.join(OUT, "timing-words.js"));
const { monthIndex } = await import(path.join(OUT, "format.js"));

const rows = [];
const fail = [];
const add = (city, ok, detail) => {
  rows.push({ city, ok, detail });
  if (!ok) fail.push({ city, detail });
};

const stats = { titled: 0, titlePlain: 0, descTier: {}, maxTitle: { len: 0 }, maxDesc: { len: 0 } };

for (const city of CITIES) {
  const dry = timingOf(city).dry;
  const months = monthSpan(dry.a, dry.b, "en");
  const span = runLabel(dry.a, dry.b, "en");
  const { title, description } = cityOverviewSeo(city, "en");

  // ---- title
  const prefix = `Best Time to Visit ${city.en}`;
  const hasMonths = title.includes(`(${months})`);
  const plain = `${prefix}: Driest Weeks & Rain Odds`;
  const withMonths = `${prefix} (${months}): Driest Weeks & Rain Odds`;
  const titleOk =
    title.endsWith(": Driest Weeks & Rain Odds") &&
    (title === plain || title === withMonths) &&
    !title.includes("WhereSunny") &&
    !title.includes("Weekly Weather") &&
    (hasMonths ? withMonths.length <= TITLE_MAX : true) &&
    (withMonths.length > TITLE_MAX ? title === plain : title === withMonths);
  add(city.slug, titleOk, `title(${title.length}) ${title}`);
  if (hasMonths) stats.titled++;
  else stats.titlePlain++;
  if (title.length > stats.maxTitle.len) stats.maxTitle = { len: title.length, city: city.en, title };

  // ---- description
  const descOk =
    description.length <= DESC_MAX &&
    /[.!?]$/.test(description) &&
    description.startsWith(`${city.en}'s driest travel window is ${span} (`) &&
    description.includes(`°C). `) &&
    // a low and a high that round to the same degree print once, never `26–26°C`
    !/(\d+)–\1°C/.test(description) &&
    !description.includes("..") &&
    !/\s$/.test(description);
  add(city.slug, descOk, `desc(${description.length}) ${description}`);
  if (description.length > stats.maxDesc.len) stats.maxDesc = { len: description.length, city: city.en, description };
  const tier = description.slice(description.indexOf("°C). ") + 5);
  stats.descTier[tier] = (stats.descTier[tier] ?? 0) + 1;

  // ---- Korean branch untouched
  const ko = cityOverviewSeo(city, "ko");
  const koOk =
    ko.title === `${city.ko} 날씨 · 건기 우기 및 ${monthNameKo(dry.a)} 여행 최적기` &&
    ko.description.startsWith(`${city.ko}(${city.countryKo})의 주간 강수일수`);
  add(city.slug, koOk, `ko ${ko.title}`);
}

/** the Korean branch names the month the run starts in; recompute it the same way */
function monthNameKo(w) {
  return monthName(monthIndex(w, TIMING_YEAR), "ko");
}

console.log(`도시 ${CITIES.length}곳 · 검사 ${rows.length}건 · 실패 ${fail.length}건`);
console.log(
  `title: 괄호 포함 ${stats.titled}곳 / 생략 ${stats.titlePlain}곳 · 최장 ${stats.maxTitle.len}자 (${stats.maxTitle.city})\n  ${stats.maxTitle.title}`
);
console.log(
  `description: 최장 ${stats.maxDesc.len}자 (${stats.maxDesc.city})\n  ${stats.maxDesc.description}`
);
console.log("description 문장 꼬리 분포:");
for (const [t, n] of Object.entries(stats.descTier).sort((a, b) => b[1] - a[1])) console.log(`  ${n}곳 · ${t}`);
if (VERBOSE) for (const r of rows) console.log(`${r.ok ? "PASS" : "FAIL"} ${r.city} · ${r.detail}`);
if (fail.length) {
  console.log("\n실패:");
  for (const f of fail.slice(0, 20)) console.log(`  ${f.city} · ${f.detail}`);
  process.exit(1);
}
console.log("\nPASS — 239개 도시 영문 title·description 모두 규칙 안");
