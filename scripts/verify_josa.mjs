#!/usr/bin/env node
/**
 * Exhaustive Korean particle check for every dynamic sentence the site can print.
 *
 * The brief: no `서울가`, `방콕는`, `마닐라이`, `부산을` … anywhere — every city name,
 * in every month/week/compare sentence, with and without a final consonant.
 *
 * How it works:
 *   1. tsc compiles lib/*.ts to CommonJS in a temp folder (the run output is not
 *      committed); the test then imports the *same* functions the pages use —
 *      lib/v3.ts templates and lib/i18n.ts — never a copy of their text.
 *   2. It builds every sentence a reader can meet:
 *        · all cities (Korean name) through every template that takes a city name
 *          (compare CTA, compare winner, compare insight, list headings, "더 맑은 주간",
 *          옷차림 전환, 검색 결과, 비교 문장 …)
 *        · all 52 week labels and month-span phrases through the templates that take
 *          a week/period label (wetNote, betterMove*, bestPeakNote, compare banners)
 *        · the year summary / wet-window sentences for every city, computed from
 *          the real 52 weeks in data/weekly.json
 *        · the three-second conclusion under every city name (`lib/conclusion`) and
 *          the compare verdict for every city in both positions (`lib/compare-verdict`),
 *          including the period labels those sentences print
 *   3. Each rendered string is scanned for `token + particle` and the particle is
 *      validated against the token's last syllable: 이/가, 은/는, 을/를, 와/과,
 *      으로/로 (ㄹ final takes 로).
 *
 * Usage: node scripts/verify_josa.mjs        (exit 1 if any mismatch)
 */

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = mkdtempSync(path.join(tmpdir(), "ws-josa-"));

// 1. compile lib/*.ts -> CommonJS, rewriting the @/lib alias to a relative require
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
  // lib/data.ts imports the weekly JSON through the "@/" alias, which tsc cannot
  // resolve outside Next; the emit still happens, and the alias is rewritten below.
  if (!readdirSync(OUT).includes("v3.js")) throw e;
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

const { v3, withJosa, withDirection, spanPhrase, spanVerdict, yearSummary, wetWindowLabel, weekName } = await import(
  path.join(OUT, "v3.js")
);
const { t } = await import(path.join(OUT, "i18n.js"));
const { cityOverviewSeo, cityWeekSeo, compareSeo } = await import(path.join(OUT, "seo.js"));
const { cityFaq, monthLines, monthLineText } = await import(path.join(OUT, "city-faq.js"));
const { monthCopy, monthSeo, regionNotes } = await import(path.join(OUT, "month-landing.js"));
const { cityConclusion, conclusionBadges } = await import(path.join(OUT, "conclusion.js"));
const { compareVerdict } = await import(path.join(OUT, "compare-verdict.js"));
const { timingOf, runLabel } = await import(path.join(OUT, "timing.js"));
const weekly = JSON.parse(readFileSync(path.join(ROOT, "data/weekly.json"), "utf8"));
const cities = weekly.cities;

// ------------------------------------------------------------ particle rule
function lastSyllable(word) {
  const last = word.trim().slice(-1);
  const code = last.charCodeAt(0);
  const hangul = code >= 0xac00 && code <= 0xd7a3;
  return { hangul, batchim: hangul && (code - 0xac00) % 28 !== 0, jong: hangul ? (code - 0xac00) % 28 : 0 };
}

/** the correct form of the particle family `p` after `word` */
function josaFor(word, p) {
  const { batchim, jong } = lastSyllable(word);
  const pair = {
    이: batchim ? "이" : "가",
    가: batchim ? "이" : "가",
    은: batchim ? "은" : "는",
    는: batchim ? "은" : "는",
    을: batchim ? "을" : "를",
    를: batchim ? "을" : "를",
    과: batchim ? "과" : "와",
    와: batchim ? "과" : "와",
    // 으로/로: a final consonant takes 으로, but ㄹ (jong 8) takes 로
    으로: batchim && jong !== 8 ? "으로" : "로",
    로: batchim && jong !== 8 ? "으로" : "로",
    이에요: batchim ? "이에요" : "예요",
    예요: batchim ? "이에요" : "예요",
  };
  return pair[p];
}

// ------------------------------------------------------------ sentences
const ko = v3("ko");
const strings = t("ko");
const tokens = new Set();
const sentences = [];
const push = (s) => {
  if (typeof s === "string" && s) sentences.push(s);
};

// every template that takes a city name
for (const c of cities) {
  tokens.add(c.ko);
  push(ko.listH(c.ko));
  push(ko.ctaWeek(c.ko));
  push(ko.ctaBest(c.ko));
  push(ko.explore.openMonth(c.ko, "5월"));
  push(strings.city.compareCta(c.ko));
  push(strings.compare.winsRain("5월 2주차", c.ko));
  push(strings.compare.insight(c.ko, "3월 2주차", "마닐라", "1월 2주차"));
  push(strings.compare.insight("마닐라", "1월 2주차", c.ko, "2월 1주차"));
  // the year / wet-window copy is computed from the city's own 52 weeks
  push(yearSummary(c, "ko"));
  const wet = wetWindowLabel(c, "ko");
  if (wet) push(ko.wetNote(wet));
  push(ko.originChip(c.ko));
  push(strings.route.from === "출발" ? `${c.ko}에서 출발` : "");

  // the page's title/description (app/**/city/[slug]), the FAQ block and its JSON-LD
  push(cityOverviewSeo(c, "ko").title);
  push(cityOverviewSeo(c, "ko").description);
  for (const w of [1, 19, 29, 44, 52]) {
    push(cityWeekSeo(c, w, "ko").title);
    push(cityWeekSeo(c, w, "ko").description);
  }
  for (const f of cityFaq(c, "ko")) {
    push(f.q);
    push(f.a);
  }
  for (const row of monthLines(c, "ko")) push(monthLineText(row, "ko"));
}

// compare metadata, both name positions covered for every city
for (const c of cities) {
  push(compareSeo(c, cities[0], 19, "ko").title);
  push(compareSeo(c, cities[0], 19, "ko").description);
  push(compareSeo(cities[0], c, 19, "ko").title);
  push(compareSeo(cities[0], c, 19, "ko").description);
}

// every week / month / span label through period templates
for (let w = 1; w <= 52; w++) {
  const label = weekName(w, "ko", 2027 === 2027 ? 2026 : 2026);
  tokens.add(label);
  push(ko.wetNote(label));
  push(ko.betterMoveWet(label));
  push(ko.betterMoveWetSmall(label));
  push(ko.betterMoveMixed(label));
  push(ko.betterClear(label));
  push(ko.bestPeakNote(label));
  push(strings.compare.winsRain(label, "서울"));
  push(strings.compare.closeRain(label));
  push(strings.compare.sameWeek(label));
  for (const b of [w, Math.min(52, w + 1)]) {
    const span = spanPhrase(w, b, "ko", 2026);
    const verdict = spanVerdict(w, "ko", 2026);
    tokens.add(span);
    tokens.add(verdict);
    push(ko.wetNote(span));
    push(ko.betterMoveWet(verdict));
    push(ko.betterClear(verdict));
    push(strings.compare.wins("서울", verdict));
    push(strings.compare.wins(cities[0].ko, verdict));
    push(ko.yearNow(verdict));
  }
}
for (const m of ["1월", "2월", "3월", "4월", "5월", "6월", "7월", "8월", "9월", "10월", "11월", "12월"]) {
  tokens.add(m);
  push(ko.popularTitle(m));
  push(ko.explore.sortedByMonth(m));
  push(ko.listH(m));
}

// month runs the year summary produces (12월~2월, 5월~10월 …)
for (let a = 1; a <= 12; a++) {
  for (let b = 1; b <= 12; b++) {
    const run = a === b ? `${a}월` : `${a}월~${b}월`;
    tokens.add(run);
    push(ko.wetNote(run));
    push(strings.compare.winsRain(`${a}월 ${b}주차`, "서울"));
  }
}

// the twelve monthly landing pages (/best-time/… · /ko/month/…), all of their words
for (let m = 0; m < 12; m++) {
  const copy = monthCopy(m, "ko");
  push(copy.h1);
  push(copy.intro);
  push(copy.facts);
  push(copy.listTitle);
  push(copy.listNote);
  push(copy.regionTitle);
  push(copy.monthsTitle);
  push(copy.allDestinations);
  push(monthSeo(m, "ko").title);
  push(monthSeo(m, "ko").description);
  for (const note of regionNotes(m, "ko")) push(note.text);
}

// the three-second conclusion: two sentences and two badges for every city, with the
// period labels they print (the dry run, the pleasant run, the heat run)
for (const c of cities) {
  const v = cityConclusion(c, "ko");
  for (const l of v.labels) tokens.add(l);
  push(v.headline);
  push(v.turning);
  push(conclusionBadges(v, "c", "ko").rain);
  push(conclusionBadges(v, "c", "ko").temp);
  // the compare card quotes the loser's own dry run, for every city that can lose
  const dry = timingOf(c).dry;
  tokens.add(runLabel(dry.a, dry.b, "ko"));
}

// the compare verdict, every city in both slots across the year
for (const c of cities) {
  for (const [x, y] of [
    [c, cities[0]],
    [cities[0], c],
  ]) {
    for (const w of [3, 19, 34, 47]) {
      const v = compareVerdict(x, y, w, "ko", 2026);
      push(v.title);
      push(v.evidence);
      if (v.alt) push(v.alt);
    }
  }
}

// ------------------------------------------------------------ scan
const JOSA = ["이에요", "으로", "예요", "이", "가", "은", "는", "을", "를", "과", "와", "로"];
const bad = [];
const byParticle = {};
let checked = 0;
const tokenList = [...tokens].sort((a, b) => b.length - a.length);

for (const s of sentences) {
  for (const tok of tokenList) {
    let from = 0;
    for (;;) {
      const i = s.indexOf(tok, from);
      if (i < 0) break;
      from = i + tok.length;
      const rest = s.slice(i + tok.length);
      const j = JOSA.find((p) => rest.startsWith(p));
      if (!j) continue;
      // a token can sit inside a longer word ("말레" in "말레이시아"): a real particle
      // is followed by a space, punctuation or the end, never by another syllable
      const after = rest.slice(j.length, j.length + 1);
      if (/[가-힣]/.test(after)) continue;
      // "로" is a substring of "으로"; indexOf order above makes 으로 win, good.
      const want = josaFor(tok, j);
      checked++;
      byParticle[j] = (byParticle[j] || 0) + 1;
      if (j !== want) bad.push({ sentence: s, token: tok, got: j, want });
    }
  }
}

// direct helper sanity, independent of any template
for (const c of cities) {
  for (const [a, b] of [["이", "가"], ["은", "는"], ["을", "를"], ["과", "와"]]) {
    const out = withJosa(c.ko, a, b);
    const j = out.slice(c.ko.length);
    if (j !== josaFor(c.ko, j)) bad.push({ sentence: out, token: c.ko, got: j, want: josaFor(c.ko, j) });
    checked++;
    byParticle[j] = (byParticle[j] || 0) + 1;
  }
  const dir = withDirection(c.ko);
  const dj = dir.slice(c.ko.length);
  if (dj !== josaFor(c.ko, dj)) bad.push({ sentence: dir, token: c.ko, got: dj, want: josaFor(c.ko, dj) });
  checked++;
  byParticle[dj] = (byParticle[dj] || 0) + 1;
}

const unique = [...new Map(bad.map((b) => [b.sentence + "|" + b.token, b])).values()];
console.log(
  JSON.stringify(
    {
      cities: cities.length,
      sentences: sentences.length,
      tokens: tokens.size,
      particleOccurrencesChecked: checked,
      byParticle,
      mismatches: unique.length,
      examples: unique.slice(0, 20),
    },
    null,
    1
  )
);
if (unique.length) process.exit(1);
