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
 *      `noindex, follow` (`data/seo-compare-whitelist.json`);
 *   5. a city page's foot links to four sunny neighbours and three comparisons with
 *      plain paths (no `?from=`), and its FAQPage JSON-LD parses;
 *   6. sitemap.xml holds the cities, the monthly landings and the whitelist pairs,
 *      and the URLs it lists answer 200.
 *
 * Usage: node scripts/verify_seo_technical.mjs            # https://wheresunny.app
 *        node scripts/verify_seo_technical.mjs --base http://localhost:3000
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argBase = process.argv.indexOf("--base");
const ORIGIN = (argBase > 0 ? process.argv[argBase + 1] : "https://wheresunny.app").replace(/\/$/, "");
const UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

const WHITELIST = JSON.parse(readFileSync(path.join(ROOT, "data/seo-compare-whitelist.json"), "utf8")).pairs;
const INDEXABLE = new Set(WHITELIST);

const rows = [];
function check(name, ok, detail) {
  rows.push({ name, ok, detail });
}

async function page(p) {
  const res = await fetch(ORIGIN + p, { headers: { "user-agent": UA } });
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
  const want = `${ORIGIN}/city/cancun`;
  const cBare = meta(bare.html, CANONICAL);
  const cFrom = meta(from.html, CANONICAL);
  const alts = hreflangs(from.html);
  const altsBare = hreflangs(bare.html);
  const wantAlts = { en: `${ORIGIN}/city/cancun`, ko: `${ORIGIN}/ko/city/cancun`, "x-default": `${ORIGIN}/city/cancun` };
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
  // the address of a comparison does not depend on the order it was typed in
  const rev = await page(`/compare/phuket-vs-bali-seminyak/w34`);
  const cRev = meta(rev.html, CANONICAL);
  check(
    "비교 주소 정규화 (phuket-vs-bali-seminyak → bali-seminyak-vs-phuket)",
    cRev === `${ORIGIN}/compare/bali-seminyak-vs-phuket/w34`,
    `canonical ${cRev}`
  );
  // both languages of a whitelisted pair are indexable
  const ko = await page(`/ko/compare/${listed}/w34`);
  check(
    `한국어 비교 /ko/compare/${listed}/w34`,
    ko.status === 200 && meta(ko.html, ROBOTS) === "index, follow",
    `HTTP ${ko.status} · robots "${meta(ko.html, ROBOTS)}"`
  );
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
  const res = await fetch(`${ORIGIN}/sitemap.xml`, { headers: { "user-agent": UA } });
  const xml = await res.text();
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const cities = locs.filter((u) => /\/city\/[^/]+$/.test(u));
  const months = locs.filter((u) => /\/best-time\/|\/month\//.test(u));
  const compares = locs.filter((u) => /\/compare\//.test(u));
  const listedPairs = new Set(compares.map((u) => /\/(?:ko\/)?compare\/([^/]+)\/w\d+$/.exec(u)?.[1]).filter(Boolean));
  const strays = [...listedPairs].filter((p) => !INDEXABLE.has(p));
  check(
    "sitemap.xml URL 구성",
    res.status === 200 &&
      cities.length === 478 &&
      months.length === 24 &&
      compares.length === WHITELIST.length * 2 &&
      compareClean(listedPairs) &&
      strays.length === 0 &&
      new Set(locs).size === locs.length,
    `HTTP ${res.status} · 전체 ${locs.length} · 도시 ${cities.length} · 월별 ${months.length} · 비교 ${compares.length}(쌍 ${listedPairs.size}) · 목록 밖 쌍 ${strays.length} · 중복 ${locs.length - new Set(locs).size}`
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
    const r = await fetch(url, { headers: { "user-agent": UA }, redirect: "manual" });
    codes.push(`${r.status} ${url.replace(ORIGIN, "")}`);
    await new Promise((r2) => setTimeout(r2, 150));
  }
  check(
    "sitemap 샘플 URL",
    codes.every((c) => c.startsWith("200 ")),
    codes.join(" · ")
  );
}

/* ------------------------------------------------------------------- report */

let failed = 0;
for (const r of rows) {
  if (!r.ok) failed++;
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}\n      ${r.detail}`);
}
console.log(`\n${rows.length - failed}/${rows.length} PASS on ${ORIGIN}`);
process.exit(failed ? 1 : 0);
