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
 *
 * Usage:
 *   node scripts/verify_canonical.mjs            # source only
 *   node scripts/verify_canonical.mjs --live     # source + https://wheresunny.app
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = "https://wheresunny.app";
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
    "/best-time/february", "/ko/month/2",
    "/best-time/december", "/ko/month/12",
    "/destinations", "/ko/destinations",
    "/about", "/ko/about", "/data", "/ko/data", "/privacy", "/ko/privacy",
  ];
  const canonicalOf = async (p) => {
    const res = await fetch(ORIGIN + p, { headers: { "user-agent": UA } });
    const html = await res.text();
    const found = /<link rel="canonical" href="([^"]+)"/.exec(html);
    const alts = {};
    // Next prints the attribute as hrefLang; HTML attribute names are case-insensitive
    for (const m of html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/gi)) alts[m[1]] = m[2];
    return { status: res.status, canonical: found ? found[1] : null, alts };
  };
  for (const p of paths) {
    const bare = await canonicalOf(p);
    const from = await canonicalOf(`${p}?from=seoul`);
    const want = p === "/" ? ORIGIN : ORIGIN + p;
    for (const [label, r] of [["bare", bare], ["from", from]]) {
      if (r.status !== 200) problems.push(`live ${label} ${p}: HTTP ${r.status}`);
      if (r.canonical !== want) problems.push(`live ${label} ${p}: canonical ${r.canonical} (want ${want})`);
      // every page names its other language and the language a reader with neither gets
      for (const h of ["en", "ko", "x-default"]) {
        if (!r.alts[h]) problems.push(`live ${label} ${p}: no hreflang ${h}`);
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
