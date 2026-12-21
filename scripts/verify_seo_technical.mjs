#!/usr/bin/env node
/**
 * The second round of technical SEO, checked on the deployed site.
 *
 * Six things went live together on 2026-12-14, and each one is only real if the
 * server answers it:
 *
 *   1. the city page's first HTML carries °C and the corrected rain line
 *      ("비 거의 없음", not "주당 비 1일 미만");
 *   2. the titles a search engine reads name the destination and the question;
 *   3. `?from=` never reaches the canonical, and every page names its two languages
 *      and x-default;
 *   4. a whitelisted comparison is `index, follow` and an unlisted one is
 *      `noindex, follow` (`data/seo-compare-whitelist.json`), and a listed pair names
 *      its one address — the sitemap line — in `canonical` and `hreflang` however many
 *      weeks into it or however backwards the reader arrived;
 *   5. a city page's foot links to four sunny neighbours and three comparisons with
 *      plain paths (no `?from=`), and its FAQPage JSON-LD parses;
 *   6. sitemap.xml holds the cities, the monthly landings and the whitelist pairs,
 *      and the URLs it lists answer 200;
 *   7. a comparison addressed without a week (`/compare/bali-seminyak-vs-phuket`)
 *      answers a real 301 to its listed week in both languages, and a pair naming a
 *      city the site does not serve answers 404 instead of a redirect.
 *
 * Usage: node scripts/verify_seo_technical.mjs            # https://wheresunny.app
 *        node scripts/verify_seo_technical.mjs --base http://localhost:3000
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/* what every page prints as its own address (lib/metadata.ts SITE_URL) — the canonical,
   hreflang and sitemap checks compare against this, not against the host they were
   fetched from, so a local `next start` makes no difference to the expectations */
const SITE = "https://wheresunny.app";

const argBase = process.argv.indexOf("--base");
/** where the pages are fetched from: production, or a local server while iterating */
const BASE = (argBase > 0 ? process.argv[argBase + 1] : SITE).replace(/\/$/, "");
const UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

/* Phase 1 (2026-12-21): the re-review allowlist lives in lib/seo-allowlist.ts — the
   51 Tier 1 city overviews and the 16 protected comparisons. `data/seo-compare-whitelist.json`
   is still the 195 pairs the site links for readers, but only the 16 are indexable now. */
const ALLOW_SRC = readFileSync(path.join(ROOT, "lib/seo-allowlist.ts"), "utf8");
function allowArray(name) {
  const m = new RegExp(`${name}\\s*=\\s*\\[([\\s\\S]*?)\\]\\s*as const`).exec(ALLOW_SRC);
  if (!m) throw new Error(`lib/seo-allowlist.ts: cannot find ${name}`);
  return [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
}
const TIER1 = new Set(allowArray("TIER1_CITY_SLUGS"));
const INDEXABLE = new Set(allowArray("PROTECTED_COMPARE_PAIRS"));

/*
 * The one address of each comparison, as the site itself states it: the `<loc>` of a
 * `…/compare/<pair>/w<week>` line in sitemap.xml. The compare page's canonical and
 * hreflang, and the weekless redirect, are checked against these lines — reading them
 * from the sitemap rather than recomputing a dry week here is what makes the check able
 * to catch the two disagreeing.
 */
const SITEMAP = new Map(); // pair -> { en, ko }
const sitemapRes = await fetch(`${BASE}/sitemap.xml`, { headers: { "user-agent": UA } });
const SITEMAP_XML = await sitemapRes.text();
for (const m of SITEMAP_XML.matchAll(/<loc>([^<]+)<\/loc>/g)) {
  const line = /^https:\/\/[^/]+(\/ko)?\/compare\/([^/]+)\/w(\d+)$/.exec(m[1]);
  if (!line) continue;
  const entry = SITEMAP.get(line[2]) ?? {};
  entry[line[1] ? "ko" : "en"] = m[1];
  SITEMAP.set(line[2], entry);
}

const rows = [];
function check(name, ok, detail) {
  rows.push({ name, ok, detail });
}

async function page(p) {
  const res = await fetch(BASE + p, { headers: { "user-agent": UA } });
  const html = await res.text();
  return { status: res.status, html };
}

const meta = (html, re) => {
  const m = re.exec(html);
  return m ? m[1] : null;
};

const ROBOTS = /<meta name="robots" content="([^"]+)"/;
const CANONICAL = /<link rel="canonical" href="([^"]+)"/;
const titleOf = (html) => meta(html, /<title>([^<]*)<\/title>/);

function hreflangs(html) {
  const out = {};
  for (const m of html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/gi)) out[m[1]] = m[2];
  return out;
}

/* ------------------------------------------------------------ 1 · the city body */

{
  const { status, html } = await page("/ko/city/da-nang");
  const degrees = (html.match(/°C/g) ?? []).length;
  const good = html.includes("비 거의 없음");
  const stale = /주당 비 1일 미만|주당 비 0일|주당 비는 거의 없음,/.test(html);
  check(
    "/ko/city/da-nang 초기 HTML",
    status === 200 && degrees > 0 && good && !stale,
    `HTTP ${status} · °C ${degrees}회 · "비 거의 없음" ${good ? "있음" : "없음"} · 옛 문구 ${stale ? "남아 있음" : "없음"}`
  );
}

/* ----------------------------------------------------------------- 2 · the titles */

{
  const en = await page("/city/cancun");
  const ko = await page("/ko/city/da-nang");
  const tEn = titleOf(en.html);
  const tKo = titleOf(ko.html);
  check(
    "<title> /city/cancun",
    en.status === 200 && /Cancún/.test(tEn ?? "") && /Best Time to Visit/i.test(tEn ?? ""),
    `HTTP ${en.status} · ${tEn}`
  );
  check(
    "<title> /ko/city/da-nang",
    ko.status === 200 && /다낭 날씨/.test(tKo ?? "") && /여행 최적기/.test(tKo ?? ""),
    `HTTP ${ko.status} · ${tKo}`
  );
}

/* ------------------------------------------------- 3 · canonical and hreflang */

{
  const bare = await page("/city/cancun");
  const from = await page("/city/cancun?from=destinations");
  const want = `${SITE}/city/cancun`;
  const cBare = meta(bare.html, CANONICAL);
  const cFrom = meta(from.html, CANONICAL);
  const alts = hreflangs(from.html);
  const altsBare = hreflangs(bare.html);
  const wantAlts = { en: `${SITE}/city/cancun`, ko: `${SITE}/ko/city/cancun`, "x-default": `${SITE}/city/cancun` };
  const altOk = (a) => Object.entries(wantAlts).every(([k, v]) => a[k] === v);
  check(
    "/city/cancun?from=destinations canonical",
    from.status === 200 && cBare === want && cFrom === want,
    `HTTP ${from.status} · bare ${cBare} · from ${cFrom} · 기대 ${want}`
  );
  check(
    "hreflang en/ko/x-default",
    altOk(altsBare) && altOk(alts),
    `bare ${JSON.stringify(altsBare)} · ?from ${JSON.stringify(alts)}`
  );
}

/* ------------------------------------------------- 4 · index vs noindex compare */

{
  const listed = "bali-seminyak-vs-phuket";
  const unlisted = "helsinki-vs-da-nang";
  const a = await page(`/compare/${listed}/w34`);
  const b = await page(`/compare/${unlisted}/w10`);
  const rA = meta(a.html, ROBOTS);
  const rB = meta(b.html, ROBOTS);
  check(
    `화이트리스트 비교 /compare/${listed}/w34`,
    a.status === 200 && rA === "index, follow" && INDEXABLE.has(listed),
    `HTTP ${a.status} · robots "${rA}"`
  );
  check(
    `비화이트리스트 비교 /compare/${unlisted}/w10`,
    b.status === 200 && rB === "noindex, follow" && !INDEXABLE.has(unlisted),
    `HTTP ${b.status} · robots "${rB}"`
  );
  // a listed pair has one week to be canonicalised to — a crawler keeps one page, not 52
  const enLine = SITEMAP.get(listed)?.en;
  const koLine = SITEMAP.get(listed)?.ko;
  check(
    `화이트리스트 비교 canonical 통일 (/compare/${listed}/w34)`,
    a.status === 200 && Boolean(enLine) && meta(a.html, CANONICAL) === enLine,
    `HTTP ${a.status} · canonical ${meta(a.html, CANONICAL)} · sitemap ${enLine}`
  );
  // the address of a comparison does not depend on the order it was typed in
  const rev = await page("/compare/phuket-vs-bali-seminyak/w34");
  const cRev = meta(rev.html, CANONICAL);
  const altRev = hreflangs(rev.html);
  check(
    "비교 주소 정규화 (phuket-vs-bali-seminyak/w34 → 대표 주 1개)",
    rev.status === 200 && cRev === enLine && altRev.en === enLine && altRev.ko === koLine && altRev["x-default"] === enLine,
    `HTTP ${rev.status} · canonical ${cRev} · hreflang ${JSON.stringify(altRev)} · 기대 en ${enLine} / ko ${koLine}`
  );
  // both languages of a whitelisted pair are indexable, and the Korean page names the Korean line
  const ko = await page(`/ko/compare/${listed}/w34`);
  check(
    `한국어 비교 /ko/compare/${listed}/w34`,
    ko.status === 200 && meta(ko.html, ROBOTS) === "index, follow" && meta(ko.html, CANONICAL) === koLine,
    `HTTP ${ko.status} · robots "${meta(ko.html, ROBOTS)}" · canonical ${meta(ko.html, CANONICAL)} · 기대 ${koLine}`
  );
  // an unlisted pair keeps the week it was asked for — it is noindex anyway
  const wantUnlisted = `${SITE}/compare/da-nang-vs-helsinki/w10`;
  check(
    `비화이트리스트 비교 canonical 유지 (/compare/${unlisted}/w10)`,
    meta(b.html, CANONICAL) === wantUnlisted,
    `canonical ${meta(b.html, CANONICAL)} · 기대 ${wantUnlisted}`
  );
  // the reader still sees week 34 — the canonical moved, the page did not
  check(
    "주차 콘텐츠 유지 (/compare/bali-seminyak-vs-phuket/w34 = 34주차)",
    a.html.includes(">W34<") && ko.html.includes("34주차"),
    `EN W34 ${a.html.includes(">W34<") ? "있음" : "없음"} · KO 34주차 ${ko.html.includes("34주차") ? "있음" : "없음"}`
  );
}

/* ------------------------------------------- 4b · Phase 1 noindex allowlist */

{
  const listedCity = "dubai"; // Tier 1
  const otherCity = "london"; // outside Tier 1
  const okCity = await page(`/city/${listedCity}`);
  const noCity = await page(`/city/${otherCity}`);
  check(
    "Tier 1 도시 개요 index / 밖 도시 noindex",
    meta(okCity.html, ROBOTS) === "index, follow" &&
      meta(noCity.html, ROBOTS) === "noindex, follow" &&
      meta(noCity.html, CANONICAL) === `${SITE}/city/${otherCity}` &&
      !TIER1.has(otherCity),
    `/${listedCity} robots "${meta(okCity.html, ROBOTS)}" · /${otherCity} robots "${meta(noCity.html, ROBOTS)}" canonical ${meta(noCity.html, CANONICAL)}`
  );
  for (const p of ["/city/dubai/w/50", "/ko/city/perth/w/50", "/city/bangkok/w/20"]) {
    const w = await page(p);
    check(
      `주간 페이지 noindex + self-canonical (${p})`,
      w.status === 200 && meta(w.html, ROBOTS) === "noindex, follow" && meta(w.html, CANONICAL) === SITE + p,
      `HTTP ${w.status} · robots "${meta(w.html, ROBOTS)}" · canonical ${meta(w.html, CANONICAL)}`
    );
  }
  // no SSR anchor may carry ?from= or ?w= any more
  let param = 0;
  for (const p of ["/", "/ko", "/destinations", "/ko/destinations", "/city/bangkok", "/compare/seattle-vs-vancouver/w28"]) {
    const pg = await page(p);
    param += [...pg.html.matchAll(/href="([^"]+)"/g)].filter((m) => /[?&](from|w)=/.test(m[1])).length;
  }
  check("SSR 내부링크 ?from=/?w= 잔여 0", param === 0, `표본 6페이지 쿼리 링크 ${param}개`);
}

/* ------------------------------------------------------- 5 · the foot of a city */

{
  const koPage = await page("/ko/city/da-nang");
  const enPage = await page("/city/cancun");
  for (const [label, html, headA, headB] of [
    ["/ko/city/da-nang", koPage.html, "의 다른 추천 여행지", "인기 날씨 비교"],
    ["/city/cancun", enPage.html, "More sunny destinations", "Popular weather comparisons"],
  ]) {
    const start = html.indexOf(headA);
    const foot = html.indexOf("<footer", start > 0 ? start : 0);
    const seg = start >= 0 ? html.slice(start, foot > start ? foot : start + 12000) : "";
    const cityLinks = [...seg.matchAll(/href="((?:\/ko)?\/city\/[^"]+)"/g)].map((m) => m[1]);
    const cmpLinks = [...seg.matchAll(/href="((?:\/ko)?\/compare\/[^"]+)"/g)].map((m) => m[1]);
    const query = [...cityLinks, ...cmpLinks].filter((h) => h.includes("?"));
    check(
      `${label} 하단 내부 링크`,
      Boolean(seg) && seg.includes(headB) && cityLinks.length === 4 && cmpLinks.length === 3 && query.length === 0,
      `도시 ${cityLinks.length}곳 · 비교 ${cmpLinks.length}곳 · 쿼리 붙은 링크 ${query.length}개 · ${[...cityLinks, ...cmpLinks].join(" ")}`
    );

    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    let parsed = 0;
    let faq = false;
    for (const raw of blocks) {
      try {
        const obj = JSON.parse(raw);
        parsed++;
        if (obj["@type"] === "FAQPage" && Array.isArray(obj.mainEntity) && obj.mainEntity.length >= 3) faq = true;
      } catch {
        /* reported below as a count mismatch */
      }
    }
    check(
      `${label} FAQPage JSON-LD`,
      blocks.length > 0 && parsed === blocks.length && faq,
      `ld+json ${blocks.length}개 · 파싱 ${parsed}개 · FAQPage ${faq ? "유효(질문 3개 이상)" : "없음/부족"}`
    );
  }
}

/* ---------------------------------------------------------------- 6 · sitemap */

{
  const res = sitemapRes;
  const xml = SITEMAP_XML;
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const cities = locs.filter((u) => /\/city\/[^/]+$/.test(u));
  const months = locs.filter((u) => /\/best-time\/|\/month\//.test(u));
  const compares = locs.filter((u) => /\/compare\//.test(u));
  const listedPairs = new Set(compares.map((u) => /\/(?:ko\/)?compare\/([^/]+)\/w\d+$/.exec(u)?.[1]).filter(Boolean));
  const strays = [...listedPairs].filter((p) => !INDEXABLE.has(p));
  const policies = locs.filter((u) => /\/(about|data|privacy|terms|contact)$/.test(u));
  const expectedTotal = 4 + months.length + policies.length + TIER1.size * 2 + INDEXABLE.size * 2;
  check(
    "sitemap.xml URL 구성",
    res.status === 200 &&
      cities.length === TIER1.size * 2 &&
      months.length === 24 &&
      policies.length === 10 &&
      compares.length === INDEXABLE.size * 2 &&
      locs.length === 172 &&
      locs.length === expectedTotal &&
      compareClean(listedPairs) &&
      strays.length === 0 &&
      new Set(locs).size === locs.length,
    `HTTP ${res.status} · 전체 ${locs.length} · 도시 ${cities.length} · 월별 ${months.length} · 정책 ${policies.length} · 비교 ${compares.length}(쌍 ${listedPairs.size}) · 목록 밖 쌍 ${strays.length} · 중복 ${locs.length - new Set(locs).size}`
  );

  function compareClean(pairs) {
    return [...pairs].every((p) => {
      const [a, b] = p.split("-vs-");
      return a && b && a <= b;
    });
  }

  const samples = [
    cities[0],
    cities[cities.length - 1],
    months[0],
    months[months.length - 1],
    compares[0],
    compares[compares.length - 1],
  ].filter(Boolean);
  const codes = [];
  for (const url of samples) {
    // a local run asks the local server the same question the sitemap answers in production
    const target = BASE === SITE ? url : url.replace(SITE, BASE);
    const r = await fetch(target, { headers: { "user-agent": UA }, redirect: "manual" });
    codes.push(`${r.status} ${url.replace(SITE, "")}`);
    await new Promise((r2) => setTimeout(r2, 150));
  }
  check(
    "sitemap 샘플 URL",
    codes.every((c) => c.startsWith("200 ")),
    codes.join(" · ")
  );
}

/* -------------------------------------------------- 7 · the weekless comparison */

{
  const hit = async (p) => {
    const r = await fetch(BASE + p, { headers: { "user-agent": UA }, redirect: "manual" });
    return { status: r.status, location: r.headers.get("location") };
  };
  const listed = "bali-seminyak-vs-phuket";
  const enLine = SITEMAP.get(listed)?.en;
  const koLine = SITEMAP.get(listed)?.ko;
  const en = await hit(`/compare/${listed}`);
  const ko = await hit(`/ko/compare/${listed}`);
  check(
    `주차 없는 비교 301 → 대표 주 (/compare/${listed})`,
    en.status === 301 && en.location === enLine,
    `HTTP ${en.status} · location ${en.location} · 기대 301 + ${enLine}`
  );
  check(
    `주차 없는 비교 301 → 대표 주 (/ko/compare/${listed})`,
    ko.status === 301 && ko.location === koLine,
    `HTTP ${ko.status} · location ${ko.location} · 기대 301 + ${koLine}`
  );
  // the pair typed backwards lands on the same one address
  const rev = await hit("/compare/phuket-vs-bali-seminyak");
  check(
    "역순 주차 없는 비교 301 (phuket-vs-bali-seminyak)",
    rev.status === 301 && rev.location === enLine,
    `HTTP ${rev.status} · location ${rev.location} · 기대 301 + ${enLine}`
  );
  // a pair naming a city the site does not serve is a 404, not a redirect to a 404
  for (const bad of ["/compare/nowhere-vs-bali-seminyak", "/ko/compare/bali-seminyak-vs-bali-seminyak"]) {
    const r = await hit(bad);
    check(`유효하지 않은 쌍 404 (${bad})`, r.status === 404, `HTTP ${r.status}${r.location ? ` · location ${r.location}` : ""}`);
  }
  // and what a 301 leads to answers 200 naming that same line as its canonical
  if (enLine) {
    const target = await page(enLine.replace(SITE, ""));
    check(
      "301 목적지 200",
      target.status === 200 && meta(target.html, CANONICAL) === enLine,
      `HTTP ${target.status} · canonical ${meta(target.html, CANONICAL)} · 기대 ${enLine}`
    );
  }
}

/* ------------------------------------------------------------------- report */

let failed = 0;
for (const r of rows) {
  if (!r.ok) failed++;
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}\n      ${r.detail}`);
}
console.log(`\n${rows.length - failed}/${rows.length} PASS on ${BASE}`);
process.exit(failed ? 1 : 0);
