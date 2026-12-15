// Live sweep: every English city page on production, as a crawler sees it.
// Reads the slugs from data/weekly.json, fetches each page once, and checks the
// <title> and <meta description> against the rules the brief sets.
const fs = require("fs");
const cities = require("../data/weekly.json").cities;
const UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const unescape = (s) =>
  s
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");

(async () => {
  const bad = [];
  let maxT = { len: 0 }, maxD = { len: 0 }, withMonths = 0, plain = 0;
  const samples = [];
  for (const [i, c] of cities.entries()) {
    const res = await fetch(`https://wheresunny.app/city/${c.slug}`, { headers: { "user-agent": UA } });
    const html = await res.text();
    const t = unescape(/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? "");
    const d = unescape(/<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? "");
    const c14 = /<link rel="canonical" href="([^"]*)"/.exec(html)?.[1];
    const tBase = t.replace(" · WhereSunny", "");
    const problems = [];
    if (res.status !== 200) problems.push(`HTTP ${res.status}`);
    if (!tBase.startsWith(`Best Time to Visit ${c.en}`)) problems.push("title prefix");
    if (!tBase.endsWith(": Driest Weeks & Rain Odds")) problems.push("title suffix");
    if (t.includes("WhereSunny · WhereSunny")) problems.push("double brand");
    if (tBase.length > 68) problems.push(`title ${tBase.length}자`);
    if (d.length > 155) problems.push(`desc ${d.length}자`);
    if (!/[.!?]$/.test(d)) problems.push("desc unfinished");
    if (!d.includes("'s driest travel window is")) problems.push("desc shape");
    if (/(\d+)–\1°C/.test(d)) problems.push("lo=hi range");
    if (c14 !== `https://wheresunny.app/city/${c.slug}`) problems.push(`canonical ${c14}`);
    if (problems.length) bad.push({ slug: c.slug, problems, t: tBase, d });
    if (tBase.length > maxT.len) maxT = { len: tBase.length, slug: c.slug, t: tBase };
    if (d.length > maxD.len) maxD = { len: d.length, slug: c.slug, d };
    if (/\(\w{3}(–\w{3})?\):/.test(tBase)) withMonths++;
    else plain++;
    if (i % 40 === 0) samples.push(`${c.slug}: ${tBase} || ${d}`);
    await new Promise((r) => setTimeout(r, 120));
  }
  console.log(`도시 ${cities.length} · 실패 ${bad.length} · 괄호 월 유지 ${withMonths} / 생략 ${plain}`);
  console.log(`최장 title ${maxT.len}자 (${maxT.slug}) ${maxT.t}`);
  console.log(`최장 desc ${maxD.len}자 (${maxD.slug})`);
  for (const s of samples) console.log("  " + s);
  for (const b of bad) console.log(`FAIL ${b.slug} · ${b.problems.join(", ")} · ${b.t} · ${b.d}`);
  process.exit(bad.length ? 1 : 0);
})();
