#!/usr/bin/env node
/**
 * The reverse board's shortlist, month by month, printed for a human to judge.
 *
 * The brief: each month has to surface *that month's* clear destinations, not the same
 * all-year deserts. So this script runs the real `reverseBoard()` from lib/home-data.ts
 * (compiled, not copied) and reports three things:
 *
 *   1. every month's top six, Korean and English, with the row's comfort score, weekly
 *      rainy days and daytime high — the numbers a reader sees on the home screen;
 *   2. whether a place that is dry in all twelve months (its wettest week under one
 *      rainy day) still sits in the top nine — the failure the brief named;
 *   3. whether a scorching (high > 34°C) or freezing (high < 12°C) month reached the
 *      visible 24 — those are meant to be pushed behind the months a traveller can use.
 *
 * Usage: node scripts/verify_reverse_rank.mjs        (exit 1 on a broken rule)
 */

import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = mkdtempSync(path.join(tmpdir(), "ws-reverse-"));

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
  // lib/data.ts reads the weekly JSON through the "@/data" alias tsc cannot resolve
  // outside Next; the emit still happens and the alias is rewritten below.
  if (!readdirSync(OUT).includes("home-data.js")) throw e;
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

const { reverseBoard } = await import(path.join(OUT, "home-data.js"));
const { popularPool } = await import(path.join(OUT, "region-board.js"));

/** a place with no wet season at all: its wettest week of the year */
const WETTEST = new Map(
  popularPool().map(({ city }) => [city.slug, Math.max(...city.weeks.map((w) => w.rain))])
);

const MONTHS = ["1월", "2월", "3월", "4월", "5월", "6월", "7월", "8월", "9월", "10월", "11월", "12월"];
const boardKo = reverseBoard("ko");
const boardEn = reverseBoard("en");

const problems = [];
const chronicInTop9 = [];

for (const board of boardKo) {
  const rows = board.rows;
  const en = boardEn[board.m].rows;
  console.log(`\n${MONTHS[board.m]} — ${rows.length}곳`);
  for (let i = 0; i < 6; i++) {
    const r = rows[i];
    if (!r) continue;
    const enName = en[i]?.name ?? "";
    console.log(
      `  ${i + 1}. ${r.name} / ${enName}` +
        `  쾌적도 ${r.comfort} · 주당 비 ${r.rain.toFixed(1)}일 · 낮 ${r.hi}° · ${r.country}`
    );
  }
  if (rows.length !== 24) problems.push(`${MONTHS[board.m]}: ${rows.length} rows, expected 24`);
  const chronic = rows.slice(0, 9).filter((r) => (WETTEST.get(r.slug) ?? 0) < 1);
  if (chronic.length) chronicInTop9.push(`${MONTHS[board.m]}: ${chronic.map((r) => r.name).join(", ")}`);
  // one all-year-dry city passing through a top nine is not dominance; three is the
  // "1~9위 독식" the brief rules out
  if (chronic.length >= 3) problems.push(`${MONTHS[board.m]}: ${chronic.length} all-year-dry cities in the top 9`);
  const extreme = rows.filter((r) => r.hi > 34 || r.hi < 12);
  if (extreme.length) problems.push(`${MONTHS[board.m]}: extreme month in view — ${extreme.map((r) => `${r.name} ${r.hi}°`).join(", ")}`);
}

console.log(`\n연중 건조 도시(연중 최대 주당 비 1일 미만)가 상위 9위 안에 남은 경우: ${chronicInTop9.length ? chronicInTop9.join(" / ") : "없음"}`);
console.log(`규칙 위반: ${problems.length ? problems.join(" / ") : "없음"}`);

process.exit(problems.length ? 1 : 0);
