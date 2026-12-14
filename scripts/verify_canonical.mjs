#!/usr/bin/env node
/**
 * Every page a crawler may index says which address is the canonical one, and the
 * answer never moves with the address bar's query.
 *
 * `?from=` (the departure city a board row or the ticker named) and `?w=` (an older
 * week link) both ride in the query, and neither may become part of the canonical:
 * `/ko/city/da-nang?from=seoul` has to point at `/ko/city/da-nang`, and
 * `/ko/city/da-nang?w=20` at the week path it is rewritten to. A page that forgot
 * its `alternates.canonical` would let Google index every from-city as its own page.
 *
 * What it checks:
 *   1. source — every route file under app/ that renders content declares
 *      `alternates.canonical` as a plain path, built from route params only. A
 *      canonical built from `searchParams` is rejected outright.
 *   2. live (with --live) — one address of each kind, bare and with `?from=seoul`:
 *      the printed <link rel="canonical"> must be the same both times, and must be
 *      the origin + the path without the query.
 *   3. a comparison is one page with one address. 195 whitelisted pairs are reachable
 *      at 52 weeks and in either order, and all of them name the single line
 *      sitemap.xml lists (the alphabetical pair at the drier city's first dry week) in
 *      `canonical` and in all three `hreflang` values. The script reads those lines out
 *      of the sitemap instead of rebuilding the week, so the page and the sitemap are
 *      checked against each other. A pair outside the list keeps the week it was asked
 *      for and still folds the two orders into the alphabetical address.
 *
 * Usage:
 *   node scripts/verify_canonical.mjs                     # source only
 *   node scripts/verify_canonical.mjs --live              # source + https://wheresunny.app
 *   node scripts/verify_canonical.mjs --live --base http://localhost:3111
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
/* what a page prints as its own address (lib/metadata.ts SITE_URL) — every expectation
   below is written against this, whatever host the pages were fetched from */
const ORIGIN = "https://wheresunny.app";
const argBase = process.argv.indexOf("--base");
/** where the pages are fetched from: production, or a local `next start` while iterating */
const BASE = (argBase > 0 ? process.argv[argBase + 1] : ORIGIN).replace(/\/$/, "");
const problems = [];

/* ---------------------------------------------------------------- 1. source */

/** every page.tsx / route.tsx under app/, deepest last */
function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (/^(page|not-found)\.tsx$/.test(name) || name === "sitemap.ts" || name === "robots.ts") out.push(p);
  }
  return out;
}

const STATIC_CANONICAL = {
  // a fixed address per locale page, written by hand
  "privacy": "/privacy",
  "ko/privacy": "/ko/privacy",
  "data": "/data",
  "ko/data": "/ko/data",
  "about": "/about",
  "ko/about": "/ko/about",
  "terms": "/terms",
  "ko/terms": "/ko/terms",
  "contact": "/contact",
  "ko/contact": "/ko/contact",
  "destinations": "/destinations",
  "ko/destinations": "/ko/destinations",
};

for (const file of walk(path.join(ROOT, "app"))) {
  const rel = path.relative(ROOT, file).split(path.sep).join("/");
  const src = readFileSync(file, "utf8");
  const isPage = /\/(page|not-found)\.tsx$/.test("/" + rel);
  if (!isPage) continue;
  // 404 screens are noindex by status and carry no canonical
  if (rel.includes("not-found") || rel.includes("catch-all") || /\[\.\.\.rest\]/.test(rel)) continue;

  if (/searchParams/.test(src) && /canonical/.test(src)) {
    problems.push(`${rel}: canonical is built near searchParams — it must ignore the query`);
  }
  if (!/canonical/.test(src)) {
    problems.push(`${rel}: no alternates.canonical`);
    continue;
  }
  // a canonical with a template hole that is not a route param would be a query leak
  const m = /canonical:\s*(`[^`]*`|"[^"]*")/.exec(src);
  if (m && /\$\{[^}]*search|searchParams/.test(m[1])) {
    problems.push(`${rel}: canonical interpolates the query — ${m[1]}`);
  }
  const key = rel.replace("app/", "").replace(/\/page\.tsx$/, "").replace(/^\((en|ko)\)\//, "");
  if (STATIC_CANONICAL[key] && !m) problems.push(`${rel}: canonical is not a plain string`);
}

/* ------------------------------------------------------------------ 2. live */

if (process.argv.includes("--live")) {
  const UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
  const paths = [
    "/", "/ko",
    "/city/da-nang", "/ko/city/da-nang",
    "/city/bangkok/w/20", "/ko/city/bangkok/w/20",
    "/compare/da-nang-vs-seoul/w10", "/ko/compare/da-nang-vs-seoul/w10",
    "/compare/bali-seminyak-vs-phuket/w34", "/ko/compare/bali-seminyak-vs-phuket/w34",
    "/compare/phuket-vs-bali-seminyak/w34",
    "/compare/helsinki-vs-da-nang/w34",
    "/best-time/february", "/ko/month/2",
    "/best-time/december", "/ko/month/12",
    "/destinations", "/ko/destinations",
    "/about", "/ko/about", "/data", "/ko/data", "/privacy", "/ko/privacy",
    "/terms", "/ko/terms", "/contact", "/ko/contact",
  ];
  const canonicalOf = async (p) => {
    const res = await fetch(BASE + p, { headers: { "user-agent": UA } });
    const html = await res.text();
    const found = /<link rel="canonical" href="([^"]+)"/.exec(html);
    const alts = {};
    // Next prints the attribute as hrefLang; HTML attribute names are case-insensitive
    for (const m of html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/gi)) alts[m[1]] = m[2];
    return { status: res.status, canonical: found ? found[1] : null, alts };
  };

  /*
   * The one address of each comparison, as the site itself states it: `<loc>` of a
   * `…/compare/<pair>/w<week>` line in sitemap.xml. Reading it from there (rather than
   * recomputing the dry week here) is the point — the sitemap, the page's canonical and
   * its hreflang have to agree, and this is where a disagreement would show.
   */
  const SITEMAP = new Map(); // pair -> { en, ko }
  {
    const res = await fetch(`${BASE}/sitemap.xml`, { headers: { "user-agent": UA } });
    const xml = await res.text();
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const line = /^https:\/\/[^/]+(\/ko)?\/compare\/([^/]+)\/w(\d+)$/.exec(m[1]);
      if (!line) continue;
      const entry = SITEMAP.get(line[2]) ?? {};
      entry[line[1] ? "ko" : "en"] = m[1];
      SITEMAP.set(line[2], entry);
    }
  }
  /** the address a page must name — the sitemap line, or the alphabetical week asked for */
  const compareOf = (p) => {
    const m = /^(\/ko)?\/compare\/([^/]+)\/w(\d+)$/.exec(p);
    if (!m) return null;
    const [x, y] = m[2].split("-vs-");
    const pair = x <= y ? m[2] : `${y}-vs-${x}`;
    const lang = m[1] ? "ko" : "en";
    const line = SITEMAP.get(pair)?.[lang];
    if (line) return { kind: "listed", pair, canonical: line };
    const base = `${ORIGIN}${m[1] ?? ""}/compare/${pair}/w${m[3]}`;
    return { kind: "unlisted", pair, canonical: base, alts: { en: base.replace("/ko/compare/", "/compare/"), ko: `${ORIGIN}/ko/compare/${pair}/w${m[3]}`, "x-default": base.replace("/ko/compare/", "/compare/") } };
  };

  for (const p of paths) {
    const bare = await canonicalOf(p);
    const from = await canonicalOf(`${p}?from=seoul`);
    const cmp = compareOf(p);
    const want = cmp ? cmp.canonical : p === "/" ? ORIGIN : ORIGIN + p;
    for (const [label, r] of [["bare", bare], ["from", from]]) {
      if (r.status !== 200) problems.push(`live ${label} ${p}: HTTP ${r.status}`);
      if (r.canonical !== want) problems.push(`live ${label} ${p}: canonical ${r.canonical} (want ${want})`);
      // every page names its other language and the language a reader with neither gets
      for (const h of ["en", "ko", "x-default"]) {
        if (!r.alts[h]) problems.push(`live ${label} ${p}: no hreflang ${h}`);
      }
      // a comparison's hreflang names the same one address as its canonical
      if (cmp) {
        const altWant =
          cmp.kind === "listed"
            ? { en: SITEMAP.get(cmp.pair).en, ko: SITEMAP.get(cmp.pair).ko, "x-default": SITEMAP.get(cmp.pair).en }
            : cmp.alts;
        for (const h of ["en", "ko", "x-default"]) {
          if (r.alts[h] !== altWant[h]) problems.push(`live ${label} ${p}: hreflang ${h} ${r.alts[h]} (want ${altWant[h]})`);
        }
      }
    }
  }
  // a week rewritten from ?w= must canonicalise to the week's path
  const w = await canonicalOf("/ko/city/da-nang?w=10");
  if (w.canonical !== `${ORIGIN}/ko/city/da-nang/w/10`) {
    problems.push(`live ?w= rewrite: canonical ${w.canonical} (want ${ORIGIN}/ko/city/da-nang/w/10)`);
  }
}

console.log(problems.length ? problems.join("\n") : "ok — every indexable page carries a query-free canonical");
process.exit(problems.length ? 1 : 0);
