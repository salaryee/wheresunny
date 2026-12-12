#!/usr/bin/env node
/**
 * Every country code the site can show must have a flag file, and the whitelist in
 * lib/flags.ts must name exactly the files that are there.
 *
 *   node scripts/verify_flags.mjs
 *
 * Exits 1 when a code in data/weekly.json has no SVG (the ticker, a card or the city
 * header would draw nothing), when lib/flags.ts names a file that is not in
 * public/flags/3x2 (a 404 and a broken image), or when a file is not an SVG. Run it
 * after adding a city or refreshing the flag set; the browser check that every file
 * actually decodes is the Playwright pass in the handoff.
 */
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "public", "flags", "3x2");

const files = readdirSync(dir).filter((f) => f.endsWith(".svg")).map((f) => f.slice(0, -4));
const fileSet = new Set(files);

// the whitelist is one concatenated literal; take the tokens between `const CODES`
// and its `.split(" ")`, so codes quoted in the comment above cannot be mistaken for it
const lib = readFileSync(join(root, "lib", "flags.ts"), "utf8");
const from = lib.indexOf("const CODES");
const block = lib.slice(from, lib.indexOf(";", from));
const listedSet = new Set((block.match(/"[^"]*"/g) ?? []).join(" ").match(/[A-Z]{2}/g) ?? []);

const weekly = JSON.parse(readFileSync(join(root, "data", "weekly.json"), "utf8"));
const cities = weekly.cities ?? [];
const used = new Set(cities.map((c) => String(c.cc ?? "").toUpperCase()));

const missingFile = [...used].filter((cc) => !fileSet.has(cc));
const notListed = [...used].filter((cc) => !listedSet.has(cc));
const listedWithoutFile = [...listedSet].filter((cc) => !fileSet.has(cc));
const badSvg = files.filter((cc) => {
  const body = readFileSync(join(dir, `${cc}.svg`), "utf8");
  return !body.startsWith("<svg") || !body.includes("viewBox");
});
const notThumb = files.filter((cc) => !/^[A-Z]{2}$/.test(cc));

const rows = [
  ["cities in data/weekly.json", cities.length],
  ["distinct country codes used", used.size],
  ["SVG files in public/flags/3x2", files.length],
  ["codes named in lib/flags.ts", listedSet.size],
];
for (const [label, n] of rows) console.log(`${label.padEnd(34)} ${n}`);

const problems = [
  ["used but has no SVG file".padEnd(34), missingFile],
  ["used but not in lib/flags.ts".padEnd(34), notListed],
  ["in lib/flags.ts but no file".padEnd(34), listedWithoutFile],
  ["file is not a 3:2 SVG".padEnd(34), badSvg],
  ["file name is not a 2-letter code".padEnd(34), notThumb],
].filter(([, list]) => list.length);

if (problems.length) {
  for (const [label, list] of problems) console.log(`FAIL ${label} ${list.join(" ")}`);
  process.exit(1);
}
console.log(`OK  all ${used.size} codes used by the data have a flag, and every flag is listed`);
