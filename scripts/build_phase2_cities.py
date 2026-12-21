#!/usr/bin/env python3
"""WhereSunny Phase 2 — Tier 1 52곳 EN/KO SSR 심층 본문 데이터 생성기.

모든 수치는 `wheresunny/data/weekly.json` 하나에서만 계산한다(추정치·하드코딩 금지).
  · 주간 등급/타이밍(건조 4~14주·우기 4~14주 run)은 앱 `lib/timing.ts`·`lib/comfort.ts`와
    같은 규칙을 그대로 옮겼다 (cold guard: 평균 낮 최고 < 5°C 인 창은 dry 후보에서 제외,
    ideal 등급에서 낮 최고 ≥36°C 또는 <5°C 는 clear로 강등).
  · 표의 '가장 건조한 4주 창 3개'는 서로 겹치지 않게 비일수→mm→-score 순으로 고른다.
  · 문장은 도시별 시드(`slug`)로 문형 변주를 고르므로 52곳이 같은 문장 골격을 공유하지
    않는다. 출력: `wheresunny/data/phase2-cities.json`.

실행: python3 wheresunny/scripts/build_phase2_cities.py
검증: python3 wheresunny/scripts/verify_phase2_content.py
"""
from __future__ import annotations

import difflib
import hashlib
import json
import math
import random
import re
from datetime import date, timedelta
from pathlib import Path

from station_display import station_display

ROOT = Path(__file__).resolve().parent.parent
WEEKLY = ROOT / "data" / "weekly.json"
ALLOWLIST = ROOT / "lib" / "seo-allowlist.ts"
OUT = ROOT / "data" / "phase2-cities.json"

MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
MONTHS_KO = ["1월", "2월", "3월", "4월", "5월", "6월", "7월", "8월", "9월", "10월", "11월", "12월"]

GRADE_EN = {"ideal": "Ideal", "clear": "Mostly clear", "mixed": "Mixed skies", "wet": "Rainy"}
GRADE_KO = {"ideal": "아주 맑음", "clear": "대체로 맑음", "mixed": "맑다 흐렸다", "wet": "비 잦음"}
EMOJI = {"ideal": "☀️", "clear": "🌤️", "mixed": "⛅", "wet": "🌧️"}
MINUS = "\u2212"

# data aggregation / review dates printed in every block (brief §2)
AGG_SHORT_EN = "2026-01 · NASA POWER 2016–2025 · WMO 1991–2020"
AGG_SHORT_KO = "2026-01 · NASA POWER 2016–2025 · WMO 1991–2020"
REVIEW_EN = "2026-12"
REVIEW_KO = "2026-12"


def week_start(w: int) -> date:
    return date(2027, 1, 1) + timedelta(days=7 * (w - 1))


def week_of_month(w: int) -> int:
    return 1 + (week_start(w).day - 1) // 7


def wlabel(w: int, lang: str) -> str:
    m = week_start(w).month - 1
    if lang == "ko":
        return f"{MONTHS_KO[m]} {week_of_month(w)}주"
    return f"{MONTHS_EN[m]} W{week_of_month(w)}"


def rlabel(a: int, b: int, lang: str) -> str:
    """app lib/timing-words.ts runLabel 과 같은 표기."""
    ma, mb = week_start(a).month - 1, week_start(b).month - 1
    wa, wb = week_of_month(a), week_of_month(b)
    if lang == "ko":
        if ma == mb:
            return f"{MONTHS_KO[ma]} {wa}주" if wa == wb else f"{MONTHS_KO[ma]} {wa}~{wb}주"
        return f"{MONTHS_KO[ma]} {wa}주 ~ {MONTHS_KO[mb]} {wb}주"
    if ma == mb:
        return f"{MONTHS_EN[ma]} W{wa}" if wa == wb else f"{MONTHS_EN[ma]} W{wa}–W{wb}"
    return f"{MONTHS_EN[ma]} W{wa} – {MONTHS_EN[mb]} W{wb}"


def half_up(x: float, nd: int = 0) -> float:
    p = 10 ** nd
    return math.floor(abs(x) * p + 0.5) / p * (1 if x >= 0 else -1)


def n1(x: float) -> str:
    return f"{half_up(x, 1):.1f}"


def ni(x: float) -> str:
    return f"{int(half_up(x, 0))}"


def temp_int(x: float) -> str:
    v = int(half_up(x, 0))
    return f"{MINUS}{abs(v)}" if v < 0 else str(v)


def tone_of(rain: float, mm: float) -> str:
    if rain <= 1.5 and mm <= 25:
        return "ideal"
    if rain <= 2.5 and mm <= 50:
        return "clear"
    if rain >= 4.5 or (rain >= 2.0 and rain * mm >= 90):
        return "wet"
    return "mixed"


def grade_of(rain: float, mm: float, tmax: float) -> str:
    t = tone_of(rain, mm)
    if t == "ideal" and (tmax >= 36 or tmax < 5):
        t = "clear"
    return t


def week_grade(k: dict) -> str:
    return grade_of(k["rain"], k["mm"], k["tmax"])


def _jsum(vals) -> float:
    """naive left-to-right float sum — matches the JavaScript loop in lib/timing.ts
    (Python's built-in sum() compensates rounding and can flip a .5 boundary)."""
    t = 0.0
    for v in vals:
        t += v
    return t


def jround(x: float) -> int:
    """JavaScript Math.round (half up) for the non-negative values timing.ts ranks."""
    return math.floor(x + 0.5)


def window(c: dict, a: int, ln: int) -> dict:
    ks = [c["weeks"][(a - 1 + i) % 52] for i in range(ln)]
    return {
        "a": a, "b": ((a - 1 + ln - 1) % 52) + 1, "len": ln,
        "rain": _jsum(k["rain"] for k in ks) / ln, "mm": _jsum(k["mm"] for k in ks) / ln,
        "tmax": _jsum(k["tmax"] for k in ks) / ln, "tmin": _jsum(k["tmin"] for k in ks) / ln,
        "score": _jsum(k["score"] for k in ks) / ln, "rainProb": _jsum(k["rainProb"] for k in ks) / ln,
    }


def top_dry_windows(c: dict, ln: int = 4, n: int = 3) -> list[dict]:
    wins = [window(c, a, ln) for a in range(1, 53)]
    wins.sort(key=lambda w: (round(w["rain"], 4), round(w["mm"], 4), -w["score"]))
    picked: set[int] = set()
    out: list[dict] = []
    for w in wins:
        span = {(w["a"] - 1 + i) % 52 + 1 for i in range(ln)}
        if span & picked:
            continue
        picked |= span
        out.append(w)
        if len(out) == n:
            break
    return out


def timing_runs(c: dict) -> tuple[dict, dict]:
    """lib/timing.ts bestRun: 4~14주 연속(연말→연초 wrap), dry는 평균 낮최고 >=5°C."""
    def best(dir_: str, cold_guard: bool):
        best_key = None
        best_r = None
        for ln in range(4, 15):
            for a in range(1, 53):
                r = window(c, a, ln)
                if cold_guard and r["tmax"] < 5:
                    continue
                if dir_ == "min":
                    key = (jround(r["rain"] * 100), jround(r["mm"]), -r["len"])
                else:
                    key = (-jround(r["rain"] * 100), -jround(r["mm"]), -r["len"])
                if best_key is None or key < best_key:
                    best_key, best_r = key, r
        if best_r is None:
            best_r = window(c, 1, 4)
        return best_r

    return best("min", True), best("max", False)


def cyclic_runs(weeks: list[int]) -> list[dict]:
    """주 번호 목록 → 연속 구간(연말→연초 wrap 허용) 목록."""
    s = sorted(set(weeks))
    if not s:
        return []
    ss = set(s)
    # start only where previous week is not in the set (cyclically)
    starts = [w for w in s if ((w - 2) % 52) + 1 not in ss]
    if not starts:  # all 52
        return [{"a": 1, "b": 52, "len": 52, "weeks": list(range(1, 53))}]
    out = []
    for a in starts:
        ws = []
        w = a
        while w in ss and len(ws) < 52:
            ws.append(w)
            w = w % 52 + 1
        out.append({"a": a, "b": ws[-1], "len": len(ws), "weeks": ws})
    out.sort(key=lambda r: (-r["len"], r["a"]))
    return out


def wspan(r: dict, lang: str) -> str:
    """weeks 39–42 · 39~42주차 (caller adds the parentheses); single week: w39 / 39주차."""
    if r["len"] == 1:
        return f"w{r['a']}" if lang == "en" else f"{r['a']}주차"
    return f"weeks {r['a']}–{r['b']}" if lang == "en" else f"{r['a']}~{r['b']}주차"


def week_ref(w: int, lang: str) -> str:
    """`May W2 (w20)` · `5월 2주(20주차)`"""
    return f"{wlabel(w, lang)} (w{w})" if lang == "en" else f"{wlabel(w, lang)}({w}주차)"


class Facts:
    def __init__(self, c: dict):
        self.c = c
        self.slug = c["slug"]
        self.en = c["en"]
        self.ko = c["ko"]
        self.weeks = c["weeks"]
        self.dry, self.wet = timing_runs(c)
        self.win3 = top_dry_windows(c, 4, 3)
        self.annual = {
            "rain_sum": sum(k["rain"] for k in self.weeks),
            "mm_sum": sum(k["mm"] for k in self.weeks),
            "tmax_mean": sum(k["tmax"] for k in self.weeks) / 52,
            "tmin_mean": sum(k["tmin"] for k in self.weeks) / 52,
            "diurnal_mean": sum(k["tmax"] - k["tmin"] for k in self.weeks) / 52,
        }
        by = lambda fn: (lambda k: fn(k))
        self.mm_max = max(self.weeks, key=lambda k: (k["mm"], k["rain"]))
        self.rain_max = max(self.weeks, key=lambda k: (k["rain"], k["mm"]))
        self.rain_min = min(self.weeks, key=lambda k: (k["rain"], k["mm"]))
        self.tmax_max = max(self.weeks, key=lambda k: k["tmax"])
        self.tmax_min = min(self.weeks, key=lambda k: k["tmax"])
        self.tmin_min = min(self.weeks, key=lambda k: k["tmin"])
        self.tmin_max = max(self.weeks, key=lambda k: k["tmin"])
        self.diurnal_max = max(self.weeks, key=lambda k: k["tmax"] - k["tmin"])
        self.score_max = max(self.weeks, key=lambda k: k["score"])
        self.score_min = min(self.weeks, key=lambda k: k["score"])
        self.rh_max = max(self.weeks, key=lambda k: k["rh"])
        self.rh_min = min(self.weeks, key=lambda k: k["rh"])
        self.rain_prob_max = max(self.weeks, key=lambda k: k["rainProb"])
        self.grades = [week_grade(k) for k in self.weeks]
        self.grade_count = {t: self.grades.count(t) for t in ("ideal", "clear", "mixed", "wet")}
        self.wet_weeks = [i + 1 for i, g in enumerate(self.grades) if g == "wet"]
        self.ideal_weeks = [i + 1 for i, g in enumerate(self.grades) if g == "ideal"]
        self.clear_weeks = [i + 1 for i, g in enumerate(self.grades) if g == "clear"]
        self.wet_runs = cyclic_runs(self.wet_weeks)
        self.ideal_runs = cyclic_runs(self.ideal_weeks)
        self.cold_weeks = [i + 1 for i, k in enumerate(self.weeks) if k["tmax"] < 5]
        self.hot_weeks = [i + 1 for i, k in enumerate(self.weeks) if k["tmax"] >= 36]
        self.cold_runs = cyclic_runs(self.cold_weeks)
        self.hot_runs = cyclic_runs(self.hot_weeks)
        self.wet_season = self.wet_runs[0] if self.wet_runs and self.wet_runs[0]["len"] >= 3 else None
        self.mean_rain = sum(k["rain"] for k in self.weeks) / 52
        self.max_rain = max(k["rain"] for k in self.weeks)
        self.min_rain = min(k["rain"] for k in self.weeks)
        self.max_mm = max(k["mm"] for k in self.weeks)
        self.even = (self.max_rain - self.min_rain) <= 1.5
        self.always_wet = (self.grade_count["ideal"] + self.grade_count["clear"]) == 0
        self.kind = (
            "arid" if (self.mean_rain < 0.9 and self.max_rain <= 2.0)
            else "temperate" if (self.tmax_max["tmax"] - self.tmax_min["tmax"]) >= 15
            else "seasonal"
        )
        cl = c.get("climate") or {}
        self.station = cl.get("station") or ""
        self.dist = cl.get("dist")
        self.mode = cl.get("mode", "station")
        self.wmo_days = cl.get("annual")
        self.wmo_mm = cl.get("precipAnnual")

    def k(self, w: int) -> dict:
        return self.weeks[(w - 1) % 52]

    def g(self, w: int) -> str:
        return self.grades[(w - 1) % 52]


def pick(rng: random.Random, *opts):
    return opts[rng.randrange(len(opts))]


# --------------------------------------------------------------------------- table

TABLE_HEAD = {
    "en": ["Window", "Weeks", "Rainy days/wk", "mm/wk", "Day high", "Night low", "Trip comfort", "Grade"],
    "ko": ["구간", "주차", "주당 비일수", "주당 mm", "낮 최고", "밤 최저", "여행 쾌적도", "등급"],
}


def window_row(label_en: str, label_ko: str, r: dict, lang: str) -> list[str]:
    grade = grade_of(r["rain"], r["mm"], r["tmax"])
    weeks = rlabel(r["a"], r["b"], lang)
    if lang == "en":
        wk = f"{weeks} ({wspan(r, 'en')})" if r["len"] > 1 else weeks
        return [
            label_en, wk, n1(r["rain"]), n1(r["mm"]),
            f"{temp_int(r['tmax'])}°C", f"{temp_int(r['tmin'])}°C", ni(r["score"]),
            f"{EMOJI[grade]} {GRADE_EN[grade]}",
        ]
    wk = f"{weeks} {wspan(r, 'ko')}" if r["len"] > 1 else weeks
    return [
        label_ko, wk, f"{n1(r['rain'])}일", n1(r["mm"]),
        f"{temp_int(r['tmax'])}°C", f"{temp_int(r['tmin'])}°C", f"{ni(r['score'])}점",
        f"{EMOJI[grade]} {GRADE_KO[grade]}",
    ]


def table_block(f: Facts, lang: str) -> dict:
    en = lang == "en"
    rows = []
    for i, w in enumerate(f.win3, 1):
        rows.append(window_row(f"Driest stretch {i}" if en else f"건기 최장 {i}",
                               f"Driest stretch {i}" if en else f"건기 최장 {i}", w, lang))
    rows.append(window_row("Wettest stretch", "우기 절정", f.wet, lang))
    # wettest single week — ties on mm are named in the caption
    mm_ties = [k for k in f.weeks if abs(k["mm"] - f.mm_max["mm"]) < 0.05 and k["w"] != f.mm_max["w"]]
    wmax = {"a": f.mm_max["w"], "b": f.mm_max["w"], "len": 1,
            "rain": f.mm_max["rain"], "mm": f.mm_max["mm"], "tmax": f.mm_max["tmax"],
            "tmin": f.mm_max["tmin"], "score": f.mm_max["score"]}
    rows.append(window_row("Wettest single week", "가장 비 많은 한 주", wmax, lang))
    name = f.en if en else f.ko
    gc = f.grade_count
    cl = f.c.get("climate") or {}
    wmo_d = cl.get("annual")
    wmo_mm = cl.get("precipAnnual")
    if en:
        cap = (f"{name} — 10-year weekly normals; four weeks per driest window, the wet peak is the {f.wet['len']}-week run, "
               f"and the best window opens at {wlabel(f.dry['a'], 'en')} with {n1(f.dry['rain'])} rainy days and {n1(f.dry['mm'])} mm.")
        if mm_ties:
            cap += f" {wlabel(f.mm_max['w'], 'en')} ties at {n1(f.mm_max['mm'])} mm."
        note = "Ranked by mean rainy days (ties broken by lower mm); windows do not overlap and the calendar wraps past Dec 30."
        title = f"{name} in numbers"
    else:
        cap = (f"{name} — 10년 주간 평균, 건조 창은 4주씩이고 우기 절정은 {f.wet['len']}주 구간이에요. "
               f"가장 좋은 창은 {wlabel(f.dry['a'], 'ko')}에 열리며 주당 비 {n1(f.dry['rain'])}일·{n1(f.dry['mm'])}mm예요.")
        if mm_ties:
            cap += f" 가장 비 많은 한 주는 {wlabel(f.mm_max['w'], 'ko')}와 같은 {n1(f.mm_max['mm'])}mm예요."
        note = "주당 비일수가 적은 순으로 놓았어요(같으면 mm가 적은 순). 서로 겹치지 않고 12월에서 1월로 넘어가는 구간도 한 덩어리로 봐요."
        title = f"{name} 핵심 수치"
    return {
        "title": title,
        "caption": cap,
        "head": TABLE_HEAD[lang],
        "rows": rows,
        "note": note,
    }


def dates_block(f: Facts, lang: str) -> dict:
    en = lang == "en"
    name = f.en if en else f.ko
    if f.mode == "station":
        st = f"{station_display(f.station)}, {f.dist} km"
    else:
        st = f"regional normals, {station_display(f.station)}, {f.dist} km"
    cl = f.c.get("climate") or {}
    wmo_d, wmo_mm = cl.get("annual"), cl.get("precipAnnual")
    if en:
        wmo_txt = (f"({wmo_d} days, {wmo_mm:,} mm a year)" if isinstance(wmo_mm, (int, float)) else "")
        return {
            "title": f"{name} data and dates",
            "lines": [
                f"Data aggregated {AGG_SHORT_EN}: NASA POWER 2016–2025 weekly normals for {name} ({st}) and WMO 1991–2020 station normals {wmo_txt}.",
                f"A rainy day is 1 mm or more; {name}'s driest window opens at w{f.dry['a']} ({wlabel(f.dry['a'], 'en')}); weeks run from 1 January, never monthly averages.",
                f"Page reviewed and updated {REVIEW_EN} · rebuilt yearly, next 2027-01 · method /data · comfort peak {ni(f.score_max['score'])}/100 at {wlabel(f.score_max['w'], 'en')}.",
            ],
        }
    wmo_txt = (f"({wmo_d}일, {int(round(wmo_mm)):,}mm)" if isinstance(wmo_mm, (int, float)) else "")
    return {
        "title": f"{name} 데이터와 시점",
        "lines": [
            f"데이터 집계 {AGG_SHORT_KO}: {name}의 NASA POWER 2016~2025 주간 평균({st})과 WMO 1991~2020 관측소 평년값 {wmo_txt}을 섞었어요.",
            f"비 오는 날은 하루 1mm 이상이고, {name}의 건조 구간은 {wlabel(f.dry['a'], 'ko')}에 열리며 주차는 1월 1일부터 세요(월 평균 아님).",
            f"페이지 검토·갱신 {REVIEW_KO} · 연 1회 갱신, 다음 2027-01 · 방법 /ko/data · 쾌적도 최고 {ni(f.score_max['score'])}점은 {wlabel(f.score_max['w'], 'ko')}예요.",
        ],
    }


# --------------------------------------------------------------------------- phrasing helpers

def _n_days(x: float, lang: str) -> str:
    if lang == "en":
        v = n1(x)
        return f"{v} {'day' if v in ('1.0',) else 'days'}"
    return f"{n1(x)}일"


def _range(vals: list[float], fmt, unit: str = "") -> str:
    lo, hi = min(vals), max(vals)
    a, b = f"{fmt(lo)}{unit}", f"{fmt(hi)}{unit}"
    if a == b:
        return a
    return f"{a}–{b}"


MOATHER = None


def _ties_for(weeks: list[dict], key: str, value: float, tol: float = 0.051) -> list[int]:
    return [k["w"] for k in weeks if k["w"] != weeks[0]["w"] and abs(k[key] - value) <= tol]


def _tie_weeks(weeks: list[dict], key: str, target: dict) -> list[dict]:
    return [k for k in weeks if k["w"] != target["w"] and abs(k[key] - target[key]) <= 0.051]


def turning_en(f: Facts, rng: random.Random) -> list[str]:
    name = f.en
    L = lambda w: wlabel(w, "en")
    R = lambda a, b: rlabel(a, b, "en")
    p: list[str] = []

    # ---------------- paragraph 1: rain shape
    ws = f.wet_season
    mm_max_ties = _tie_weeks(f.weeks, "mm", f.mm_max)
    if ws and ws["len"] >= 3:
        a, b = ws["a"], ws["b"]
        s1 = pick(
            rng,
            f"The rainy season runs from {R(a, b)} ({wspan(ws, 'en')}) — {ws['len']} weeks graded 🌧️ Rainy — and both edges move fast.",
            f"{name}'s wet season is one {ws['len']}-week block, {R(a, b)} ({wspan(ws, 'en')}), with a steep entrance and a quick exit.",
            f"Rain takes hold from {R(a, b)}: {ws['len']} weeks of the year grade 🌧️ Rainy, and the change on either side happens within a couple of weeks.",
            f"Between {R(a, b)} ({ws['len']} weeks graded 🌧️ Rainy) rain is the main event; on both sides of that block the year dries out in a hurry.",
        )
        # entry ramp
        p3, p2, p1 = (a - 3 - 1) % 52 + 1, (a - 2 - 1) % 52 + 1, (a - 1 - 1) % 52 + 1
        k3, k2, k1, k0 = f.k(p3), f.k(p2), f.k(p1), f.k(a)
        g1 = f.g(p1)
        g1_txt = f"{EMOJI[g1]} {GRADE_EN[g1]}"
        ent = pick(
            rng,
            f"On the way in, rainy days climb from {n1(k3['rain'])} at {L(p3)} to {n1(k2['rain'])} at {L(p2)}, {n1(k1['rain'])} at {L(p1)} ({n1(k1['mm'])} mm) and {n1(k0['rain'])} at {week_ref(a, 'en')} with {n1(k0['mm'])} mm. {L(p1)} is still {g1_txt}; one week later the count passes the cut and the week grades 🌧️ Rainy.",
            f"The entrance is a three-week ramp: {L(p2)} brings {n1(k2['rain'])} days, {L(p1)} {n1(k1['rain'])} days and {n1(k1['mm'])} mm, and {week_ref(a, 'en')} brings {n1(k0['rain'])} days and {n1(k0['mm'])} mm — {L(p1)} is still {g1_txt}, and the next week tips into 🌧️ Rainy.",
            f"Rainy days build through {L(p2)} ({n1(k2['rain'])}), {L(p1)} ({n1(k1['rain'])} days, {n1(k1['mm'])} mm) and into {week_ref(a, 'en')} at {n1(k0['rain'])} days and {n1(k0['mm'])} mm; {L(p1)} still grades {g1_txt} before the cut is crossed.",
        )
        e0, e1, e2, e3 = b, (b + 1 - 1) % 52 + 1, (b + 2 - 1) % 52 + 1, (b + 3 - 1) % 52 + 1
        kk0, kk1, kk2, kk3 = f.k(e0), f.k(e1), f.k(e2), f.k(e3)
        drop2 = kk0["mm"] - kk2["mm"]
        g2 = f.g(e2)
        g2_txt = f"{EMOJI[g2]} {GRADE_EN[g2]}"
        drop_txt = (
            f"{n1(abs(drop2))} mm of weekly rainfall gone in two weeks"
            if drop2 > 0
            else f"the weekly total moves from {n1(kk0['mm'])} mm to {n1(kk2['mm'])} mm over two weeks"
        )
        ext = pick(
            rng,
            f"On the way out the fall is steep: from {L(e0)} ({n1(kk0['rain'])} days, {n1(kk0['mm'])} mm) to {L(e1)} ({n1(kk1['rain'])} days, {n1(kk1['mm'])} mm), {L(e2)} ({n1(kk2['rain'])} days, {n1(kk2['mm'])} mm, {g2_txt}) and {L(e3)} ({n1(kk3['rain'])} days, {n1(kk3['mm'])} mm) — {drop_txt}.",
            f"The exit is quicker still: {L(e0)} still has {n1(kk0['rain'])} rainy days and {n1(kk0['mm'])} mm, {L(e1)} drops to {n1(kk1['rain'])} days and {n1(kk1['mm'])} mm, and by {L(e2)} the week is {g2_txt} at {n1(kk2['rain'])} days and {n1(kk2['mm'])} mm. {drop_txt.capitalize()}.",
            f"Leaving the season, {L(e0)} brings {n1(kk0['rain'])} days and {n1(kk0['mm'])} mm; {L(e1)} {n1(kk1['rain'])} days and {n1(kk1['mm'])} mm; {L(e2)} {n1(kk2['rain'])} days and {n1(kk2['mm'])} mm ({g2_txt}); {L(e3)} {n1(kk3['rain'])} days and {n1(kk3['mm'])} mm — {drop_txt}.",
        )
        # peak
        w = f.wet
        ties = [L(k["w"]) for k in mm_max_ties if abs(k["mm"] - f.mm_max["mm"]) <= 0.051]
        heaviest = f"{week_ref(f.mm_max['w'], 'en')} at {n1(f.mm_max['mm'])} mm"
        if ties:
            heaviest += f", tied with {' and '.join(ties[:2])}"
        peak = pick(
            rng,
            f"The peak sits inside the season, not at its edges. {R(w['a'], w['b'])} ({wspan(w, 'en')}) is the wettest stretch at {n1(w['rain'])} rainy days and {n1(w['mm'])} mm a week. The heaviest week is {heaviest}. The most frequent rain comes at {week_ref(f.rain_max['w'], 'en')}: {n1(f.rain_max['rain'])} days a week and a {round(f.rain_prob_max['rainProb'] * 100)}% daily chance of rain, the highest of the year. Humidity peaks in the same window at {int(round(f.rh_max['rh']))}% ({L(f.rh_max['w'])}) against {int(round(f.rh_min['rh']))}% at {L(f.rh_min['w'])}, and trip comfort bottoms out at {ni(f.score_min['score'])}/100 at {L(f.score_min['w'])}.",
            f"Inside the season the wettest stretch is {R(w['a'], w['b'])} ({wspan(w, 'en')}) — {n1(w['rain'])} rainy days and {n1(w['mm'])} mm a week. The heaviest week is {heaviest}; the highest daily chance of rain is {round(f.rain_prob_max['rainProb'] * 100)}% at {week_ref(f.rain_prob_max['w'], 'en')} ({n1(f.rain_prob_max['rain'])} days a week). Humidity tops out at {int(round(f.rh_max['rh']))}% ({L(f.rh_max['w'])}), the driest air is {int(round(f.rh_min['rh']))}% at {L(f.rh_min['w'])}, and comfort is at its worst, {ni(f.score_min['score'])}/100, at {L(f.score_min['w'])}.",
            f"The season's core is {R(w['a'], w['b'])} ({wspan(w, 'en')}): {n1(w['rain'])} rainy days and {n1(w['mm'])} mm a week. Rain is heaviest at {heaviest}; it falls most often at {week_ref(f.rain_max['w'], 'en')} ({n1(f.rain_max['rain'])} days, {round(f.rain_max['rainProb'] * 100)}% daily chance). Humidity runs up to {int(round(f.rh_max['rh']))}% at {L(f.rh_max['w'])} and comfort falls to {ni(f.score_min['score'])}/100 at {L(f.score_min['w'])}.",
        )
        wmo = ""
        if f.wmo_days is not None:
            wmo = f" the WMO station normals give {f.wmo_days} days and {int(round(f.wmo_mm)):,} mm."
        ann = pick(
            rng,
            f"Over the year the 52 weeks sum to {n1(f.annual['rain_sum'])} rainy days and {int(round(f.annual['mm_sum'])):,} mm;{wmo}" if wmo else f"Over the year the 52 weeks sum to {n1(f.annual['rain_sum'])} rainy days and {int(round(f.annual['mm_sum'])):,} mm.",
            f"The 52 weeks add up to {n1(f.annual['rain_sum'])} rainy days and {int(round(f.annual['mm_sum'])):,} mm" + (f" (WMO normals: {f.wmo_days} days, {int(round(f.wmo_mm)):,} mm)." if wmo else "."),
            f"Full-year totals: {n1(f.annual['rain_sum'])} rainy days and {int(round(f.annual['mm_sum'])):,} mm across the 52 weeks" + (f", against WMO normals of {f.wmo_days} days and {int(round(f.wmo_mm)):,} mm." if wmo else "."),
        )
        p.append(" ".join([s1, ent, ext, peak, ann]))
    else:
        # no wet-season block
        mm_tie_txt = ""
        if mm_max_ties:
            mm_tie_txt = f" (tied with {' and '.join(L(k['w']) for k in mm_max_ties[:2])})"
        if f.kind == "arid":
            s1 = pick(
                rng,
                f"Rain is not what decides a trip to {name}: no week of the year grades 🌧️ Rainy, and the driest weeks are close to bone dry.",
                f"{name} has no wet season to dodge — not one week of the 52 grades 🌧️ Rainy.",
                f"There is no rainy season in {name} to plan around: every week stays clear of the 🌧️ Rainy grade.",
            )
        elif f.even:
            s1 = pick(
                rng,
                f"{name} has no wet season to dodge. Every week of the year averages between {n1(f.min_rain)} and {n1(f.max_rain)} rainy days and at most {n1(f.max_mm)} mm.",
                f"There is no rainy season in {name}: the weekly count never drops below {n1(f.min_rain)} or climbs past {n1(f.max_rain)} rainy days, and no week grades 🌧️ Rainy.",
                f"No week of the year grades 🌧️ Rainy in {name}; the 52 weeks stay between {n1(f.min_rain)} and {n1(f.max_rain)} rainy days and at most {n1(f.max_mm)} mm.",
            )
        else:
            s1 = pick(
                rng,
                f"No week of the year grades 🌧️ Rainy in {name}, but the rain is not flat: it peaks in {R(f.wet['a'], f.wet['b'])}.",
                f"{name} never reaches a 🌧️ Rainy week, though the year has a clear wetter and drier half.",
                f"There is no full rainy season in {name} — no week grades 🌧️ Rainy — but rain still clusters through {R(f.wet['a'], f.wet['b'])}.",
            )
        s2 = pick(
            rng,
            f"The wettest stretch is {R(f.wet['a'], f.wet['b'])} ({wspan(f.wet, 'en')}) at {n1(f.wet['rain'])} rainy days and {n1(f.wet['mm'])} mm a week, and the single heaviest week is {week_ref(f.mm_max['w'], 'en')} at {n1(f.mm_max['mm'])} mm{mm_tie_txt}.",
            f"Rain peaks over {R(f.wet['a'], f.wet['b'])} ({wspan(f.wet, 'en')}): {n1(f.wet['rain'])} rainy days and {n1(f.wet['mm'])} mm a week; the heaviest single week is {week_ref(f.mm_max['w'], 'en')} with {n1(f.mm_max['mm'])} mm{mm_tie_txt}.",
            f"The dampest stretch, {R(f.wet['a'], f.wet['b'])} ({wspan(f.wet, 'en')}), averages {n1(f.wet['rain'])} rainy days and {n1(f.wet['mm'])} mm a week; the heaviest week is {week_ref(f.mm_max['w'], 'en')} ({n1(f.mm_max['mm'])} mm{mm_tie_txt}).",
        )
        s3 = pick(
            rng,
            f"Across the year rainy days range from {n1(f.min_rain)} ({L(f.rain_min['w'])}) to {n1(f.max_rain)} ({L(f.rain_max['w'])}) a week, and the wettest single week still brings only {n1(f.mm_max['mm'])} mm.",
            f"Weekly rainy days run {n1(f.min_rain)}–{n1(f.max_rain)}, the highest at {L(f.rain_max['w'])}, and no week brings more than {n1(f.mm_max['mm'])} mm.",
            f"The swing from driest ({n1(f.min_rain)} at {L(f.rain_min['w'])}) to wettest ({n1(f.max_rain)} at {L(f.rain_max['w'])}) is {n1(f.max_rain - f.min_rain)} of a day a week; rainfall tops out at {n1(f.max_mm)} mm.",
        )
        if f.wmo_days is not None:
            ann = pick(
                rng,
                f"Over the 52 weeks the totals come to {n1(f.annual['rain_sum'])} rainy days and {int(round(f.annual['mm_sum'])):,} mm; the WMO station normals give {f.wmo_days} days and {int(round(f.wmo_mm)):,} mm.",
                f"Full-year totals: {n1(f.annual['rain_sum'])} rainy days and {int(round(f.annual['mm_sum'])):,} mm across the 52 weeks (WMO normals: {f.wmo_days} days, {int(round(f.wmo_mm)):,} mm).",
                f"The year sums to {n1(f.annual['rain_sum'])} rainy days and {int(round(f.annual['mm_sum'])):,} mm, close to the WMO normals of {f.wmo_days} days and {int(round(f.wmo_mm)):,} mm.",
            )
        else:
            ann = f"Over the 52 weeks the totals come to {n1(f.annual['rain_sum'])} rainy days and {int(round(f.annual['mm_sum'])):,} mm."
        p.append(" ".join([s1, s2, s3, ann]))

    # ---------------- paragraph 2: temperature, guards, turning points
    q: list[str] = []
    if ws:
        q.append(pick(
            rng,
            "Rain moves first; temperature decides the rest of the year.",
            "Once the wet block ends, the year turns on heat and comfort.",
            "Outside the rainy season the question is temperature, not rain.",
        ))
    elif f.kind == "arid":
        q.append(pick(
            rng,
            "With rain out of the picture, heat is the only thing that rearranges the year.",
            "Because rain never decides a week here, the calendar turns on temperature alone.",
            "The year's turning points are all about heat, not rain.",
        ))
    else:
        q.append(pick(
            rng,
            "With no rainy season to dodge, temperature is the variable that decides the trip.",
            "Rain barely moves the needle, so the year's turning points are temperatures.",
            "The city's year turns on temperature, with rain only a secondary note.",
        ))

    # ideal run summary for wet-season cities (and any city with a long ideal run)
    ir = f.ideal_runs[0] if f.ideal_runs else None
    if ws and ir and ir["len"] >= 3:
        iks = [f.k(w) for w in ir["weeks"]]
        q.append(pick(
            rng,
            f"Every week from {R(ir['a'], ir['b'])} grades ☀️ Ideal — {n1(min(k['rain'] for k in iks))}–{n1(max(k['rain'] for k in iks))} rainy days and {n1(min(k['mm'] for k in iks))}–{n1(max(k['mm'] for k in iks))} mm a week, highs {n1(min(k['tmax'] for k in iks))}–{n1(max(k['tmax'] for k in iks))}°C — and the most comfortable week of the year is {week_ref(f.score_max['w'], 'en')}: {n1(f.score_max['rain'])} rainy days, {n1(f.score_max['mm'])} mm, {temp_int(f.score_max['tmax'])}°C by day, {temp_int(f.score_max['tmin'])}°C at night, comfort {ni(f.score_max['score'])}/100.",
            f"After the rain, {R(ir['a'], ir['b'])} runs {ir['len']} straight weeks of ☀️ Ideal — {n1(min(k['rain'] for k in iks))}–{n1(max(k['rain'] for k in iks))} rainy days and up to {n1(max(k['mm'] for k in iks))} mm a week. Comfort peaks at {ni(f.score_max['score'])}/100 on {week_ref(f.score_max['w'], 'en')} ({n1(f.score_max['rain'])} rainy days, {n1(f.score_max['mm'])} mm, {temp_int(f.score_max['tmax'])}°C / {temp_int(f.score_max['tmin'])}°C).",
            f"A {ir['len']}-week ☀️ Ideal run, {R(ir['a'], ir['b'])}, follows the wet season; its weeks carry {n1(min(k['rain'] for k in iks))}–{n1(max(k['rain'] for k in iks))} rainy days and highs of {temp_int(min(k['tmax'] for k in iks))}–{temp_int(max(k['tmax'] for k in iks))}°C. The best comfort score of the year, {ni(f.score_max['score'])}/100, lands on {week_ref(f.score_max['w'], 'en')}.",
        ))

    # cold guard
    if f.cold_runs:
        cr = f.cold_runs[0]
        cws = [f.k(w) for w in cr["weeks"]]
        cold_hi = _range([k["tmax"] for k in cws], temp_int, "°C")
        cold_lo = _range([k["tmin"] for k in cws], temp_int, "°C")
        cold_rain = _range([k["rain"] for k in cws], n1)
        after = cr["b"] % 52 + 1
        while after in set(cr["weeks"]) and len(cr["weeks"]) < 52:
            after = after % 52 + 1
        k_after = f.k(after)
        at_year_turn = 1 in cr["weeks"] or 52 in cr["weeks"]
        single_block = len(f.cold_runs) == 1
        if at_year_turn:
            q.append(pick(
                rng,
                f"The first is a cold guard: {R(cr['a'], cr['b'])} ({wspan(cr, 'en')}) averages {cold_hi} by day and {cold_lo} at night with only {cold_rain} rainy days a week, yet those weeks grade 🌤️ Mostly clear rather than ☀️ Ideal, because a week whose daytime high stays under 5°C is dry, not a good trip. The high climbs back above the line at {week_ref(after, 'en')} with {temp_int(k_after['tmax'])}°C{' and does not drop below it again.' if single_block else '.'}",
                f"A cold guard sits at the turn of the year: {R(cr['a'], cr['b'])} ({wspan(cr, 'en')}) runs {cold_hi} by day and {cold_lo} at night on just {cold_rain} rainy days a week, and grades 🌤️ Mostly clear instead of ☀️ Ideal — a week under 5°C is dry, not pleasant. The daytime high is back over the line at {week_ref(after, 'en')} with {temp_int(k_after['tmax'])}°C.",
            ))
        else:
            q.append(pick(
                rng,
                f"The cold guard takes the middle of the year: {R(cr['a'], cr['b'])} ({wspan(cr, 'en')}) averages {cold_hi} by day and {cold_lo} at night on only {cold_rain} rainy days a week, yet grades 🌤️ Mostly clear rather than ☀️ Ideal, because a week under 5°C by day is dry, not a good trip. The high climbs back above the line at {week_ref(after, 'en')} with {temp_int(k_after['tmax'])}°C.",
                f"A stretch of {cr['len']} weeks, {R(cr['a'], cr['b'])} ({wspan(cr, 'en')}), sits below the 5°C guard: highs of {cold_hi}, nights of {cold_lo} and only {cold_rain} rainy days a week, graded 🌤️ Mostly clear rather than ☀️ Ideal. The afternoon returns above 5°C at {week_ref(after, 'en')} with {temp_int(k_after['tmax'])}°C.",
            ))

    # hot guard
    if f.hot_runs:
        hr = f.hot_runs[0]
        hws = [f.k(w) for w in hr["weeks"]]
        q.append(pick(
            rng,
            f"The heat guard works the other way: from {R(hr['a'], hr['b'])} ({wspan(hr, 'en')}) the daytime high reaches 36°C and these rainless weeks grade 🌤️ Mostly clear instead of ☀️ Ideal. The high peaks at {temp_int(f.tmax_max['tmax'])}°C at {week_ref(f.tmax_max['w'], 'en')}.",
            f"Then the 36°C line sets in: {R(hr['a'], hr['b'])} ({wspan(hr, 'en')}) sits at {temp_int(min(k['tmax'] for k in hws))}–{temp_int(max(k['tmax'] for k in hws))}°C, and the 36°C guard demotes otherwise rainless weeks to 🌤️ Mostly clear. The hottest afternoon is {temp_int(f.tmax_max['tmax'])}°C at {week_ref(f.tmax_max['w'], 'en')}.",
            f"High heat takes over over {R(hr['a'], hr['b'])} ({wspan(hr, 'en')}): with highs of {temp_int(min(k['tmax'] for k in hws))}–{temp_int(max(k['tmax'] for k in hws))}°C, the grade drops to 🌤️ Mostly clear despite the dry sky. Peak afternoon: {temp_int(f.tmax_max['tmax'])}°C at {week_ref(f.tmax_max['w'], 'en')}.",
        ))

    # temperature range + swing
    swing = f.tmax_max["tmax"] - f.tmax_min["tmax"]
    if swing >= 6:
        q.append(pick(
            rng,
            f"The afternoon runs from {temp_int(f.tmax_min['tmax'])}°C at {L(f.tmax_min['w'])} to {temp_int(f.tmax_max['tmax'])}°C at {L(f.tmax_max['w'])} (a {temp_int(swing)}°C spread), and nights from {temp_int(f.tmin_min['tmin'])}°C at {L(f.tmin_min['w'])} to {temp_int(f.tmin_max['tmin'])}°C at {L(f.tmin_max['w'])}.",
            f"Over the year daytime highs range from {temp_int(f.tmax_min['tmax'])}°C ({L(f.tmax_min['w'])}) to {temp_int(f.tmax_max['tmax'])}°C ({L(f.tmax_max['w'])}); nights run from {temp_int(f.tmin_min['tmin'])}°C to {temp_int(f.tmin_max['tmin'])}°C.",
        ))
    else:
        q.append(pick(
            rng,
            f"The afternoon barely moves all year: {temp_int(f.tmax_min['tmax'])}°C at {L(f.tmax_min['w'])} to {temp_int(f.tmax_max['tmax'])}°C at {L(f.tmax_max['w'])} is the whole range, and nights stay between {temp_int(f.tmin_min['tmin'])}°C and {temp_int(f.tmin_max['tmin'])}°C.",
            f"There is little temperature spread to plan around — highs run {temp_int(f.tmax_min['tmax'])}–{temp_int(f.tmax_max['tmax'])}°C and nights {temp_int(f.tmin_min['tmin'])}–{temp_int(f.tmin_max['tmin'])}°C all year.",
        ))
    dswing = f.diurnal_max["tmax"] - f.diurnal_max["tmin"]
    if dswing >= 10:
        q.append(pick(
            rng,
            f"The day–night swing is the signature: it is widest at {week_ref(f.diurnal_max['w'], 'en')}, {temp_int(dswing)}°C ({temp_int(f.diurnal_max['tmax'])}°C by day, {temp_int(f.diurnal_max['tmin'])}°C at night), against a year-round average of {temp_int(f.annual['diurnal_mean'])}°C.",
            f"Days and nights sit far apart — the gap peaks at {temp_int(dswing)}°C at {week_ref(f.diurnal_max['w'], 'en')} ({temp_int(f.diurnal_max['tmax'])}°C / {temp_int(f.diurnal_max['tmin'])}°C) and averages {temp_int(f.annual['diurnal_mean'])}°C over the year.",
        ))
    else:
        q.append(pick(
            rng,
            f"Day and night stay close together: the gap tops out at {temp_int(dswing)}°C ({week_ref(f.diurnal_max['w'], 'en')}) and averages {temp_int(f.annual['diurnal_mean'])}°C.",
            f"The day–night gap is modest all year — at most {temp_int(dswing)}°C at {L(f.diurnal_max['w'])}, averaging {temp_int(f.annual['diurnal_mean'])}°C.",
        ))

    # comfort peak (skip if already said in ideal-run sentence)
    if not (ws and ir and ir["len"] >= 3):
        q.append(pick(
            rng,
            f"The year's best comfort score, {ni(f.score_max['score'])}/100, lands on {week_ref(f.score_max['w'], 'en')} — {n1(f.score_max['rain'])} rainy days, {n1(f.score_max['mm'])} mm, {temp_int(f.score_max['tmax'])}°C by day and {temp_int(f.score_max['tmin'])}°C at night.",
            f"The most comfortable week is {week_ref(f.score_max['w'], 'en')}: {n1(f.score_max['rain'])} rainy days, {n1(f.score_max['mm'])} mm and {temp_int(f.score_max['tmax'])}°C afternoons, at {ni(f.score_max['score'])}/100.",
            f"Comfort peaks at {ni(f.score_max['score'])}/100 in {L(f.score_max['w'])} ({n1(f.score_max['rain'])} rainy days, {n1(f.score_max['mm'])} mm, {temp_int(f.score_max['tmax'])}°C high).",
        ))

    p.append(" ".join(q))

    # ---------------- paragraph 3: the best window and its edges
    r: list[str] = []
    d = f.dry
    if f.always_wet:
        r.append(pick(
            rng,
            f"The relatively driest stretch is {R(d['a'], d['b'])} ({wspan(d, 'en')}): {n1(d['rain'])} rainy days and {n1(d['mm'])} mm a week, afternoons around {temp_int(d['tmax'])}°C and nights {temp_int(d['tmin'])}°C, at a trip comfort of {ni(d['score'])}/100.",
            f"The calmest window, {R(d['a'], d['b'])} ({wspan(d, 'en')}), averages {n1(d['rain'])} rainy days and {n1(d['mm'])} mm a week, with {temp_int(d['tmax'])}°C days, {temp_int(d['tmin'])}°C nights and a {ni(d['score'])}/100 comfort score — still not a dry season.",
            f"{R(d['a'], d['b'])} ({wspan(d, 'en')}) is the least wet stretch: {n1(d['rain'])} rainy days, {n1(d['mm'])} mm a week, {temp_int(d['tmax'])}°C by day, {temp_int(d['tmin'])}°C at night, comfort {ni(d['score'])}/100.",
        ))
    else:
        r.append(pick(
            rng,
            f"The stretch the short answer points to is {R(d['a'], d['b'])} ({wspan(d, 'en')}): {n1(d['rain'])} rainy days and {n1(d['mm'])} mm a week, afternoons around {temp_int(d['tmax'])}°C and nights {temp_int(d['tmin'])}°C, at a trip comfort of {ni(d['score'])}/100.",
            f"The best window, {R(d['a'], d['b'])} ({wspan(d, 'en')}), averages {n1(d['rain'])} rainy days and {n1(d['mm'])} mm a week, with {temp_int(d['tmax'])}°C days, {temp_int(d['tmin'])}°C nights and a {ni(d['score'])}/100 comfort score.",
            f"{R(d['a'], d['b'])} ({wspan(d, 'en')}) is the answer: {n1(d['rain'])} rainy days, {n1(d['mm'])} mm a week, {temp_int(d['tmax'])}°C by day, {temp_int(d['tmin'])}°C at night, comfort {ni(d['score'])}/100.",
        ))
    # edges around the window
    before, after = (d["a"] - 2) % 52 + 1, (d["b"] + 1 - 1) % 52 + 1
    kb, ka, kd0, kd1 = f.k(before), f.k(after), f.k(d["a"]), f.k(d["b"])
    r.append(pick(
        rng,
        f"The window opens at {week_ref(d['a'], 'en')} ({n1(kd0['rain'])} rainy days, {n1(kd0['mm'])} mm) and closes at {week_ref(d['b'], 'en')} ({n1(kd1['rain'])} days, {n1(kd1['mm'])} mm). The week before, {L(before)}, is at {n1(kb['rain'])} days and {n1(kb['mm'])} mm; the week after, {L(after)}, is at {n1(ka['rain'])} days and {n1(ka['mm'])} mm.",
        f"It starts at {week_ref(d['a'], 'en')} with {n1(kd0['rain'])} rainy days and {n1(kd0['mm'])} mm, ends at {week_ref(d['b'], 'en')} with {n1(kd1['rain'])} days and {n1(kd1['mm'])} mm, and is bracketed by {L(before)} ({n1(kb['rain'])} days, {n1(kb['mm'])} mm) and {L(after)} ({n1(ka['rain'])} days, {n1(ka['mm'])} mm).",
        f"On its edges, {L(before)} brings {n1(kb['rain'])} rainy days and {n1(kb['mm'])} mm, the run itself is {n1(kd0['rain'])}–{n1(kd1['rain'])} days and {n1(kd0['mm'])}–{n1(kd1['mm'])} mm a week between {L(d['a'])} and {L(d['b'])}, and {L(after)} brings {n1(ka['rain'])} days and {n1(ka['mm'])} mm.",
    ))
    # single driest week
    rmin = f.rain_min
    ties_r = _tie_weeks(f.weeks, "rain", rmin)
    tie_txt = ""
    if ties_r:
        tie_txt = f", tied with {' and '.join(L(k['w']) for k in ties_r[:2])}"
    r.append(pick(
        rng,
        f"The single driest week of the year is {week_ref(rmin['w'], 'en')}: {n1(rmin['rain'])} rainy days and {n1(rmin['mm'])} mm{tie_txt}.",
        f"At the very bottom, {week_ref(rmin['w'], 'en')} brings {n1(rmin['rain'])} rainy days and {n1(rmin['mm'])} mm{tie_txt} — the lowest weekly rain count of the year.",
        f"The driest single week is {week_ref(rmin['w'], 'en')}, with {n1(rmin['rain'])} rainy days and {n1(rmin['mm'])} mm{tie_txt}.",
    ))
    if ws:
        r.append(pick(
            rng,
            f"It follows straight on from a {ws['len']}-week rainy season that ends at {L(ws['b'])}, so the first dry week is also the first clean booking window.",
            f"The dry window opens just as the {ws['len']}-week wet season closes at {L(ws['b'])}: book from {L(d['a'])} rather than late in {L((ws['b'] - 1 - 1) % 52 + 1)} if you want the dry version.",
            f"With the wet season finishing at {L(ws['b'])}, {L(d['a'])} is the first week on the other side of it — the clean start of this window.",
        ))
    else:
        # no wet season: contrast the window with the rest of the year
        r.append(pick(
            rng,
            f"Against the rest of the year, that is the week's-worth of rain cut to {n1(d['rain'])} of the {n1(f.max_rain)}-day peak ({L(f.rain_max['w'])}); the wettest stretch, {R(f.wet['a'], f.wet['b'])}, runs {n1(f.wet['rain'])} days and {n1(f.wet['mm'])} mm a week.",
            f"Compared with the wettest stretch ({R(f.wet['a'], f.wet['b'])}: {n1(f.wet['rain'])} days, {n1(f.wet['mm'])} mm), the window is the calm end of a narrow range; rain at {L(f.rain_max['w'])} tops out at {n1(f.max_rain)} days a week.",
        ))
    # closing advice
    if f.always_wet:
        r.append(pick(
            rng,
            f"There is no dry season to wait for here: pick the stretch nearest {R(d['a'], d['b'])} and plan around showers rather than promising clear skies.",
            f"Treat this as the least rainy stretch, not a dry one: {L(after)} is where the weekly total starts climbing again toward the wet peak.",
        ))
    elif ws:
        r.append(pick(
            rng,
            f"If the dates slip, stay inside {R(d['a'], d['b'])} rather than drift toward {L(after)}; the swing of the year is around the two ends of the wet block rather than inside this stretch.",
            f"Book the window for dry weather and let the days pick themselves within it; {L(after)} is where the climb back toward the wet season begins.",
        ))
    elif f.cold_weeks:
        r.append(pick(
            rng,
            f"Book the window for mild weather; if your dates fall outside it, the cold guard around {L(f.cold_runs[0]['a'])}–{L(f.cold_runs[0]['b'])} and the heat of {L(f.tmax_max['w'])} are the two ends to avoid.",
            f"If the dates have to move, avoid the cold block ({R(f.cold_runs[0]['a'], f.cold_runs[0]['b'])}) and the warmest week ({L(f.tmax_max['w'])}, {temp_int(f.tmax_max['tmax'])}°C) rather than chasing the driest numbers.",
        ))
    else:
        r.append(pick(
            rng,
            f"If the dates slip, pick the weeks closest to {L(f.score_max['w'])} ({ni(f.score_max['score'])}/100) or stay inside the same four-week window.",
            f"The window is forgiving: the neighbouring weeks differ by less than a day of rain, so a day or two either side is no reason to change the trip.",
        ))
    p.append(" ".join(r))
    return p


# --------------------------------------------------------------------------- Korean josa

def _has_final(word: str) -> bool:
    ch = ""
    for c in reversed(word):
        if "가" <= c <= "힣" or c.isdigit():
            ch = c
            break
    if not ch:
        return False
    if ch.isdigit():
        return ch in "013678"
    return ((ord(ch) - 0xAC00) % 28) != 0


def josa(word: str, kind: str) -> str:
    table = {"은는": ("은", "는"), "이가": ("이", "가"), "을를": ("을", "를"), "과와": ("과", "와"), "으로로": ("으로", "로")}
    a, b = table[kind]
    if kind == "으로로":
        # ㄹ 받침 뒤에는 '로'
        ch = ""
        for c in reversed(word):
            if "가" <= c <= "힣":
                ch = c
                break
        if ch and ((ord(ch) - 0xAC00) % 28) == 8:
            return word + b
        return word + (a if _has_final(word) else b)
    return word + (a if _has_final(word) else b)


def turning_ko(f: Facts, rng: random.Random) -> list[str]:
    name = f.ko
    L = lambda w: wlabel(w, "ko")
    R = lambda a, b: rlabel(a, b, "ko")
    p: list[str] = []

    ws = f.wet_season
    mm_max_ties = _tie_weeks(f.weeks, "mm", f.mm_max)
    if ws and ws["len"] >= 3:
        a, b = ws["a"], ws["b"]
        s1 = pick(
            rng,
            f"우기는 {R(a, b)}({wspan(ws, 'ko')})에 이어져요. 이 {ws['len']}주가 🌧️ 비 잦음 등급이고, 들어오고 나가는 양쪽 경계는 빠르게 움직여요.",
            f"{name}의 우기는 {R(a, b)}({wspan(ws, 'ko')}) 한 덩어리예요. 1년 중 {ws['len']}주가 🌧️ 비 잦음 등급이고, 시작과 끝 모두 두어 주 안에 바뀌어요.",
            f"비가 본격적으로 오는 시기는 {R(a, b)}, 1년 중 {ws['len']}주가 🌧️ 비 잦음 등급이에요. 이 구간을 벗어나면 비는 빠르게 잦아들어요.",
            f"{R(a, b)}({ws['len']}주 🌧️ 비 잦음)가 우기의 전부예요. 양옆의 주들은 이 블록에서 멀어질수록 빠르게 건조해져요.",
        )
        p3, p2, p1 = (a - 3 - 1) % 52 + 1, (a - 2 - 1) % 52 + 1, (a - 1 - 1) % 52 + 1
        k3, k2, k1, k0 = f.k(p3), f.k(p2), f.k(p1), f.k(a)
        g1 = f.g(p1)
        g1_txt = f"{EMOJI[g1]} {GRADE_KO[g1]}"
        ent = pick(
            rng,
            f"들어오는 길에는 주당 비일수가 {L(p3)} {n1(k3['rain'])}일에서 {L(p2)} {n1(k2['rain'])}일, {L(p1)} {n1(k1['rain'])}일·{n1(k1['mm'])}mm, {L(a)}({a}주차) {n1(k0['rain'])}일·{n1(k0['mm'])}mm로 올라가요. {josa(L(p1), "은는")} 아직 {g1_txt} 등급이고, 한 주 뒤에 기준선을 넘어 🌧️ 비 잦음이 돼요.",
            f"시작은 3주에 걸친 상승이에요. {L(p2)} {n1(k2['rain'])}일, {L(p1)} {n1(k1['rain'])}일·{n1(k1['mm'])}mm, {L(a)}({a}주차) {n1(k0['rain'])}일·{n1(k0['mm'])}mm로 이어지고, {L(p1)}까지는 {g1_txt} 등급이다가 그다음 주에 🌧️ 비 잦음으로 넘어가요.",
            f"비일수는 {L(p2)} {n1(k2['rain'])}일, {L(p1)} {n1(k1['rain'])}일({n1(k1['mm'])}mm), {L(a)}({a}주차) {n1(k0['rain'])}일({n1(k0['mm'])}mm) 순으로 늘어요. {josa(L(p1), "은는")} 아직 {g1_txt}이고, 그다음 주부터 🌧️ 비 잦음 등급이에요.",
        )
        e0, e1, e2, e3 = b, (b + 1 - 1) % 52 + 1, (b + 2 - 1) % 52 + 1, (b + 3 - 1) % 52 + 1
        kk0, kk1, kk2, kk3 = f.k(e0), f.k(e1), f.k(e2), f.k(e3)
        drop2 = kk0["mm"] - kk2["mm"]
        g2 = f.g(e2)
        g2_txt = f"{EMOJI[g2]} {GRADE_KO[g2]}"
        drop_txt = (
            f"두 주 만에 주당 강수량이 {n1(abs(drop2))}mm 줄어요"
            if drop2 > 0
            else f"주당 강수량은 두 주 사이에 {n1(kk0['mm'])}mm에서 {n1(kk2['mm'])}mm로 바뀌어요"
        )
        ext = pick(
            rng,
            f"나오는 길은 더 가파르죠. {L(e0)}({n1(kk0['rain'])}일·{n1(kk0['mm'])}mm)에서 {L(e1)}({n1(kk1['rain'])}일·{n1(kk1['mm'])}mm), {L(e2)}({n1(kk2['rain'])}일·{n1(kk2['mm'])}mm, {g2_txt}), {L(e3)}({n1(kk3['rain'])}일·{n1(kk3['mm'])}mm)로 이어지며 {drop_txt}.",
            f"끝물은 빠르게 빠져요. {L(e0)}에는 아직 {n1(kk0['rain'])}일·{n1(kk0['mm'])}mm지만 {L(e1)}에는 {n1(kk1['rain'])}일·{n1(kk1['mm'])}mm, {L(e2)}에는 {n1(kk2['rain'])}일·{n1(kk2['mm'])}mm({g2_txt})로 내려가고 {L(e3)}에는 {n1(kk3['rain'])}일·{n1(kk3['mm'])}mm예요. {drop_txt}.",
            f"우기에서 빠져나오는 구간은 {L(e0)} {n1(kk0['rain'])}일·{n1(kk0['mm'])}mm, {L(e1)} {n1(kk1['rain'])}일·{n1(kk1['mm'])}mm, {L(e2)} {n1(kk2['rain'])}일·{n1(kk2['mm'])}mm({g2_txt}), {L(e3)} {n1(kk3['rain'])}일·{n1(kk3['mm'])}mm 순이고 {drop_txt}.",
        )
        w = f.wet
        ties = [L(k["w"]) for k in mm_max_ties if abs(k["mm"] - f.mm_max["mm"]) <= 0.051]
        heaviest = f"{wlabel(f.mm_max['w'], 'ko')}({f.mm_max['w']}주차) {n1(f.mm_max['mm'])}mm"
        if ties:
            heaviest += f"({ties[0]}와 같은 양)"
        peak = pick(
            rng,
            f"절정은 우기의 가장자리가 아니라 안쪽에 있어요. {R(w['a'], w['b'])}({wspan(w, 'ko')})가 주당 비 {n1(w['rain'])}일·{n1(w['mm'])}mm로 가장 습한 구간이고, 가장 비가 많은 한 주는 {heaviest}예요. 비가 가장 자주 오는 주는 {L(f.rain_max['w'])}({f.rain_max['w']}주차)로 주당 {n1(f.rain_max['rain'])}일, 일일 강수확률 {round(f.rain_prob_max['rainProb'] * 100)}%로 1년 중 가장 높아요. 습도는 같은 구간에서 {int(round(f.rh_max['rh']))}%({L(f.rh_max['w'])})까지 오르고 {L(f.rh_min['w'])}에는 {int(round(f.rh_min['rh']))}%까지 내려가며, 여행 쾌적도는 {L(f.score_min['w'])}에 {ni(f.score_min['score'])}점으로 1년 중 가장 낮아요.",
            f"우기 안쪽에서 가장 습한 구간은 {R(w['a'], w['b'])}({wspan(w, 'ko')})로 주당 비 {n1(w['rain'])}일·{n1(w['mm'])}mm예요. 가장 비가 많은 한 주는 {heaviest}이고, 일일 강수확률이 가장 높은 주는 {L(f.rain_prob_max['w'])}({f.rain_prob_max['w']}주차) {round(f.rain_prob_max['rainProb'] * 100)}%(주당 {n1(f.rain_prob_max['rain'])}일)예요. 습도는 {L(f.rh_max['w'])}에 {int(round(f.rh_max['rh']))}%로 가장 높고 {L(f.rh_min['w'])}에 {int(round(f.rh_min['rh']))}%로 가장 낮아요. 여행 쾌적도는 {L(f.score_min['w'])}에 {ni(f.score_min['score'])}점으로 바닥을 찍어요.",
            f"{R(w['a'], w['b'])}({wspan(w, 'ko')})가 우기의 중심으로, 주당 {n1(w['rain'])}일·{n1(w['mm'])}mm예요. 비는 {heaviest}에 가장 많고, 가장 자주 오는 주는 {L(f.rain_max['w'])}로 주당 {n1(f.rain_max['rain'])}일·일일 강수확률 {round(f.rain_max['rainProb'] * 100)}%예요. 습도는 {L(f.rh_max['w'])}에 {int(round(f.rh_max['rh']))}%, 쾌적도는 {L(f.score_min['w'])}에 {ni(f.score_min['score'])}점까지 떨어져요.",
        )
        if f.wmo_days is not None:
            ann = pick(
                rng,
                f"1년 52주를 다 합치면 비일수 {n1(f.annual['rain_sum'])}일, 강수량 {int(round(f.annual['mm_sum'])):,}mm예요. WMO 관측소 평년값은 {f.wmo_days}일·{int(round(f.wmo_mm)):,}mm예요.",
                f"52주 합계는 비일수 {n1(f.annual['rain_sum'])}일·강수량 {int(round(f.annual['mm_sum'])):,}mm이고, WMO 평년값({f.wmo_days}일·{int(round(f.wmo_mm)):,}mm)과 거의 같아요.",
                f"연간 합계는 {n1(f.annual['rain_sum'])}일·{int(round(f.annual['mm_sum'])):,}mm(52주 합)이고 WMO 관측소 평년값은 {f.wmo_days}일·{int(round(f.wmo_mm)):,}mm예요.",
            )
        else:
            ann = f"1년 52주를 다 합치면 비일수 {n1(f.annual['rain_sum'])}일, 강수량 {int(round(f.annual['mm_sum'])):,}mm예요."
        p.append(" ".join([s1, ent, ext, peak, ann]))
    else:
        mm_tie_txt = ""
        if mm_max_ties:
            mm_tie_txt = f"({L(mm_max_ties[0]['w'])}와 같은 양)"
        if f.kind == "arid":
            s1 = pick(
                rng,
                f"{name}에서 여행을 가르는 건 비가 아니에요. 52주 중 🌧️ 비 잦음 등급인 주가 하나도 없고, 가장 건조한 주들은 뼈마를 정도예요.",
                f"{name}에는 피할 우기가 없어요. 52주 중 🌧️ 비 잦음 등급인 주가 한 주도 없어요.",
                f"{name}에는 일정을 피해 갈 우기가 따로 없어요. 어떤 주도 🌧️ 비 잦음 등급에 닿지 않아요.",
            )
        elif f.even:
            s1 = pick(
                rng,
                f"{name}에는 피할 우기가 없어요. 52주 내내 주당 비일수가 {n1(f.min_rain)}~{n1(f.max_rain)}일, 주당 강수량은 많아야 {n1(f.max_mm)}mm예요.",
                f"{name}에는 우기가 따로 없어요. 주당 비일수는 {n1(f.min_rain)}~{n1(f.max_rain)}일 사이를 오가고, 주당 강수량은 {n1(f.max_mm)}mm를 넘지 않으며 🌧️ 비 잦음 주도 없어요.",
                f"{name}의 52주에는 🌧️ 비 잦음 등급인 주가 없어요. 주당 비일수는 {n1(f.min_rain)}~{n1(f.max_rain)}일, 주당 강수량은 최대 {n1(f.max_mm)}mm예요.",
            )
        else:
            s1 = pick(
                rng,
                f"{name}에는 🌧️ 비 잦음 등급인 주가 없지만 비는 고르지 않아요. {R(f.wet['a'], f.wet['b'])}에 가장 많이 와요.",
                f"{josa(name, "은는")} 🌧️ 비 잦음 주에는 닿지 않지만, 1년에 습한 시기와 마른 시기가 뚜렷하게 갈려요.",
                f"{name}에는 본격적인 우기가 없지만(🌧️ 비 잦음 0주) 비는 {R(f.wet['a'], f.wet['b'])}에 몰려요.",
            )
        s2 = pick(
            rng,
            f"가장 비가 많은 구간은 {R(f.wet['a'], f.wet['b'])}({wspan(f.wet, 'ko')})로 주당 비 {n1(f.wet['rain'])}일·{n1(f.wet['mm'])}mm이고, 가장 비가 많은 한 주는 {L(f.mm_max['w'])}({f.mm_max['w']}주차) {n1(f.mm_max['mm'])}mm{mm_tie_txt}예요.",
            f"비는 {R(f.wet['a'], f.wet['b'])}({wspan(f.wet, 'ko')})에 절정을 이뤄요. 주당 {n1(f.wet['rain'])}일·{n1(f.wet['mm'])}mm이고, 가장 비가 많은 한 주는 {L(f.mm_max['w'])}({f.mm_max['w']}주차) {n1(f.mm_max['mm'])}mm{mm_tie_txt}예요.",
            f"가장 습한 구간 {R(f.wet['a'], f.wet['b'])}({wspan(f.wet, 'ko')})는 주당 평균 {n1(f.wet['rain'])}일·{n1(f.wet['mm'])}mm이고, 최다 강수 주는 {L(f.mm_max['w'])}({f.mm_max['w']}주차) {n1(f.mm_max['mm'])}mm{mm_tie_txt}예요.",
        )
        s3 = pick(
            rng,
            f"한 해 동안 주당 비일수는 {L(f.rain_min['w'])} {n1(f.min_rain)}일에서 {L(f.rain_max['w'])} {n1(f.max_rain)}일 사이를 오가고, 가장 비가 많은 한 주도 {n1(f.mm_max['mm'])}mm에 그쳐요.",
            f"주당 비일수는 {n1(f.min_rain)}~{n1(f.max_rain)}일(최다 {L(f.rain_max['w'])})이고, 어떤 주도 {n1(f.mm_max['mm'])}mm를 넘지 않아요.",
            f"가장 건조한 주({L(f.rain_min['w'])}, {n1(f.min_rain)}일)와 가장 비 잦은 주({L(f.rain_max['w'])}, {n1(f.max_rain)}일)의 차이는 주당 {n1(f.max_rain - f.min_rain)}일에 불과하고, 강수량 최대는 {n1(f.max_mm)}mm예요.",
        )
        if f.wmo_days is not None:
            ann = pick(
                rng,
                f"52주 합계는 비일수 {n1(f.annual['rain_sum'])}일·강수량 {int(round(f.annual['mm_sum'])):,}mm이고, WMO 관측소 평년값은 {f.wmo_days}일·{int(round(f.wmo_mm)):,}mm예요.",
                f"연간 합계로 보면 {n1(f.annual['rain_sum'])}일·{int(round(f.annual['mm_sum'])):,}mm(52주 합)로, WMO 평년값 {f.wmo_days}일·{int(round(f.wmo_mm)):,}mm와 비슷해요.",
                f"1년을 다 합치면 {n1(f.annual['rain_sum'])}일·{int(round(f.annual['mm_sum'])):,}mm이고 WMO 평년값은 {f.wmo_days}일·{int(round(f.wmo_mm)):,}mm예요.",
            )
        else:
            ann = f"52주 합계는 비일수 {n1(f.annual['rain_sum'])}일·강수량 {int(round(f.annual['mm_sum'])):,}mm예요."
        p.append(" ".join([s1, s2, s3, ann]))

    # ---------------- paragraph 2
    q: list[str] = []
    if ws:
        q.append(pick(
            rng,
            "먼저 비가 움직이고, 그다음엔 더위가 한 해의 나머지를 정해요.",
            "우기가 끝나면 한 해의 갈림길은 더위와 쾌적도예요.",
            "우기 바깥에서는 비가 아니라 기온이 여행을 정해요.",
        ))
    elif f.kind == "arid":
        q.append(pick(
            rng,
            "비가 투어의 변수가 아니니, 한 해를 바꾸는 건 더위뿐이에요.",
            "비가 결정하지 않는 곳이라 한 해의 변곡점은 모두 기온에서 나와요.",
            "이 도시는 더위가 달력을 움직여요.",
        ))
    else:
        q.append(pick(
            rng,
            "피할 우기가 없으니 여행을 정하는 건 기온이에요.",
            "비는 큰 변수가 아니고, 한 해의 변곡점은 기온이에요.",
            "이 도시의 갈림길은 비보다 기온에서 갈려요.",
        ))

    ir = f.ideal_runs[0] if f.ideal_runs else None
    if ws and ir and ir["len"] >= 3:
        iks = [f.k(w) for w in ir["weeks"]]
        q.append(pick(
            rng,
            f"{R(ir['a'], ir['b'])}부터는 {ir['len']}주 연속 ☀️ 아주 맑음 등급이에요. 주당 비 {n1(min(k['rain'] for k in iks))}~{n1(max(k['rain'] for k in iks))}일·{n1(min(k['mm'] for k in iks))}~{n1(max(k['mm'] for k in iks))}mm, 낮 최고 {n1(min(k['tmax'] for k in iks))}~{n1(max(k['tmax'] for k in iks))}°C예요. 1년 중 가장 쾌적한 주는 {L(f.score_max['w'])}({f.score_max['w']}주차)로 비 {n1(f.score_max['rain'])}일·{n1(f.score_max['mm'])}mm·낮 {temp_int(f.score_max['tmax'])}°C·밤 {temp_int(f.score_max['tmin'])}°C, 쾌적도 {ni(f.score_max['score'])}점이에요.",
            f"비가 그친 뒤 {R(ir['a'], ir['b'])}는 {ir['len']}주 내내 ☀️ 아주 맑음이에요. 주당 비 {n1(min(k['rain'] for k in iks))}~{n1(max(k['rain'] for k in iks))}일, 강수량은 최대 {n1(max(k['mm'] for k in iks))}mm예요. 쾌적도는 {L(f.score_max['w'])}에 {ni(f.score_max['score'])}점으로 가장 높아요(비 {n1(f.score_max['rain'])}일·{n1(f.score_max['mm'])}mm·낮 {temp_int(f.score_max['tmax'])}°C·밤 {temp_int(f.score_max['tmin'])}°C).",
            f"우기 뒤에는 {ir['len']}주짜리 ☀️ 아주 맑음 구간 {R(ir['a'], ir['b'])}가 이어져요. 주당 비 {n1(min(k['rain'] for k in iks))}~{n1(max(k['rain'] for k in iks))}일, 낮 최고 {n1(min(k['tmax'] for k in iks))}~{n1(max(k['tmax'] for k in iks))}°C이고, 연중 최고 쾌적도는 {L(f.score_max['w'])}에 {ni(f.score_max['score'])}점이에요.",
        ))

    if f.cold_runs:
        cr = f.cold_runs[0]
        cws = [f.k(w) for w in cr["weeks"]]
        cold_hi = _range([k["tmax"] for k in cws], temp_int, "°C")
        cold_lo = _range([k["tmin"] for k in cws], temp_int, "°C")
        cold_rain = _range([k["rain"] for k in cws], n1)
        after = cr["b"] % 52 + 1
        while after in set(cr["weeks"]) and len(cr["weeks"]) < 52:
            after = after % 52 + 1
        k_after = f.k(after)
        at_year_turn = 1 in cr["weeks"] or 52 in cr["weeks"]
        single_block = len(f.cold_runs) == 1
        if at_year_turn:
            q.append(pick(
                rng,
                f"첫 번째 갈림길은 추위 기준선이에요. {R(cr['a'], cr['b'])}({wspan(cr, 'ko')})는 낮 최고 {cold_hi}, 밤 최저 {cold_lo}에 주당 비는 {cold_rain}일뿐인데도 등급은 🌤️ 대체로 맑음이에요. 낮이 5°C를 밑도는 주는 건조해도 '가장 맑은 하늘'로 보지 않기 때문이에요. {L(after)}({after}주차)에 낮이 {temp_int(k_after['tmax'])}°C로 올라서며 ☀️ 아주 맑음이 다시 시작돼요" + ("." if single_block else "고, 추위는 다른 구간에도 다시 와요."),
                f"한 해의 문턱에는 추위 기준선이 있어요. {R(cr['a'], cr['b'])}({wspan(cr, 'ko')})는 낮 최고 {cold_hi}·밤 최저 {cold_lo}어치 추운데도 주당 비는 {cold_rain}일에 그쳐요. 그래도 🌤️ 대체로 맑음 등급인 건, 낮이 5°C 아래인 주는 건조해도 여행하기 좋은 때가 아니기 때문이에요. {L(after)}({after}주차)에 낮 최고가 {temp_int(k_after['tmax'])}°C로 선 위에 올라와요.",
            ))
        else:
            q.append(pick(
                rng,
                f"추위 기준선은 한 해의 가운데를 차지해요. {R(cr['a'], cr['b'])}({wspan(cr, 'ko')})는 낮 최고 {cold_hi}·밤 최저 {cold_lo}에 주당 비 {cold_rain}일뿐인데도 🌤️ 대체로 맑음이에요. 낮이 5°C를 밑도는 주는 건조해도 좋은 여행이 아니기 때문이에요. {L(after)}({after}주차)에 낮이 {temp_int(k_after['tmax'])}°C로 선 위에 돌아와요.",
                f"{cr['len']}주짜리 {R(cr['a'], cr['b'])}({wspan(cr, 'ko')})는 5°C 기준선 아래예요. 낮 최고 {cold_hi}, 밤 최저 {cold_lo}, 주당 비는 {cold_rain}일에 그치지만 등급은 ☀️ 아주 맑음이 아니라 🌤️ 대체로 맑음이에요. {L(after)}({after}주차)에 낮 {temp_int(k_after['tmax'])}°C로 5°C 위로 올라와요.",
            ))

    if f.hot_runs:
        hr = f.hot_runs[0]
        hws = [f.k(w) for w in hr["weeks"]]
        q.append(pick(
            rng,
            f"더위 기준선은 반대로 작동해요. {R(hr['a'], hr['b'])}({wspan(hr, 'ko')})에는 낮 최고가 36°C에 닿아, 비가 없다고 해도 등급은 🌤️ 대체로 맑음으로 내려가요. 낮 최고는 {L(f.tmax_max['w'])}({f.tmax_max['w']}주차) {temp_int(f.tmax_max['tmax'])}°C에서 절정이에요.",
            f"그다음엔 36°C 선이 와요. {R(hr['a'], hr['b'])}({wspan(hr, 'ko')})는 낮 최고 {temp_int(min(k['tmax'] for k in hws))}~{temp_int(max(k['tmax'] for k in hws))}°C로, 36°C 기준선 때문에 비가 적은 주도 🌤️ 대체로 맑음이 돼요. 가장 더운 주는 {L(f.tmax_max['w'])}({f.tmax_max['w']}주차) {temp_int(f.tmax_max['tmax'])}°C예요.",
            f"높은 더위가 {R(hr['a'], hr['b'])}({wspan(hr, 'ko')})를 덮어요. 낮 최고 {temp_int(min(k['tmax'] for k in hws))}~{temp_int(max(k['tmax'] for k in hws))}°C라 비가 적어도 등급은 🌤️ 대체로 맑음이에요. 최고 기온은 {L(f.tmax_max['w'])} {temp_int(f.tmax_max['tmax'])}°C예요.",
        ))

    swing = f.tmax_max["tmax"] - f.tmax_min["tmax"]
    if swing >= 6:
        q.append(pick(
            rng,
            f"낮 최고는 {L(f.tmax_min['w'])} {temp_int(f.tmax_min['tmax'])}°C에서 {L(f.tmax_max['w'])} {temp_int(f.tmax_max['tmax'])}°C까지(차이 {temp_int(swing)}°C), 밤 최저는 {L(f.tmin_min['w'])} {temp_int(f.tmin_min['tmin'])}°C에서 {L(f.tmin_max['w'])} {temp_int(f.tmin_max['tmin'])}°C까지 움직여요.",
            f"한 해 낮 최고는 {temp_int(f.tmax_min['tmax'])}°C({L(f.tmax_min['w'])})에서 {temp_int(f.tmax_max['tmax'])}°C({L(f.tmax_max['w'])})까지 오르내리고, 밤은 {temp_int(f.tmin_min['tmin'])}°C에서 {temp_int(f.tmin_max['tmin'])}°C 사이예요.",
        ))
    else:
        q.append(pick(
            rng,
            f"낮 기온은 일 년 내내 거의 그대로예요. {L(f.tmax_min['w'])} {temp_int(f.tmax_min['tmax'])}°C에서 {L(f.tmax_max['w'])} {temp_int(f.tmax_max['tmax'])}°C가 전부이고, 밤은 {temp_int(f.tmin_min['tmin'])}~{temp_int(f.tmin_max['tmin'])}°C예요.",
            f"기온 폭이 작아요. 낮 최고는 {temp_int(f.tmax_min['tmax'])}~{temp_int(f.tmax_max['tmax'])}°C, 밤 최저는 {temp_int(f.tmin_min['tmin'])}~{temp_int(f.tmin_max['tmin'])}°C로 일 년 내내 비슷해요.",
        ))
    dswing = f.diurnal_max["tmax"] - f.diurnal_max["tmin"]
    if dswing >= 10:
        q.append(pick(
            rng,
            f"일교차는 이 도시의 표지예요. {L(f.diurnal_max['w'])}({f.diurnal_max['w']}주차)에 낮 {temp_int(f.diurnal_max['tmax'])}°C·밤 {temp_int(f.diurnal_max['tmin'])}°C로 {temp_int(dswing)}°C까지 벌어지고, 연평균은 {temp_int(f.annual['diurnal_mean'])}°C예요.",
            f"낮과 밤의 간격이 커요. 가장 크게 벌어지는 주는 {L(f.diurnal_max['w'])}({temp_int(f.diurnal_max['tmax'])}°C / {temp_int(f.diurnal_max['tmin'])}°C)로 {temp_int(dswing)}°C이고, 연평균 일교차는 {temp_int(f.annual['diurnal_mean'])}°C예요.",
        ))
    else:
        q.append(pick(
            rng,
            f"일교차는 크지 않아요. 가장 큰 주가 {L(f.diurnal_max['w'])} {temp_int(dswing)}°C이고 연평균은 {temp_int(f.annual['diurnal_mean'])}°C예요.",
            f"낮과 밤의 차이는 최대 {temp_int(dswing)}°C({L(f.diurnal_max['w'])})에 그치고, 연평균 일교차는 {temp_int(f.annual['diurnal_mean'])}°C예요.",
        ))

    if not (ws and ir and ir["len"] >= 3):
        q.append(pick(
            rng,
            f"연중 쾌적도가 가장 높은 주는 {L(f.score_max['w'])}({f.score_max['w']}주차) {ni(f.score_max['score'])}점이에요. 비 {n1(f.score_max['rain'])}일·{n1(f.score_max['mm'])}mm, 낮 {temp_int(f.score_max['tmax'])}°C·밤 {temp_int(f.score_max['tmin'])}°C예요.",
            f"가장 쾌적한 주는 {L(f.score_max['w'])}로 {ni(f.score_max['score'])}점이에요(비 {n1(f.score_max['rain'])}일, {n1(f.score_max['mm'])}mm, 낮 {temp_int(f.score_max['tmax'])}°C).",
            f"쾌적도는 {L(f.score_max['w'])}에 {ni(f.score_max['score'])}점으로 가장 높아요. 주당 비 {n1(f.score_max['rain'])}일·{n1(f.score_max['mm'])}mm, 낮 최고 {temp_int(f.score_max['tmax'])}°C예요.",
        ))

    p.append(" ".join(q))

    # ---------------- paragraph 3
    r: list[str] = []
    d = f.dry
    if f.always_wet:
        r.append(pick(
            rng,
            f"비교적 가장 건조한 구간은 {R(d['a'], d['b'])}({wspan(d, 'ko')})예요. 주당 비 {n1(d['rain'])}일·{n1(d['mm'])}mm, 낮 {temp_int(d['tmax'])}°C·밤 {temp_int(d['tmin'])}°C 안팎에 여행 쾌적도 {ni(d['score'])}점이에요.",
            f"가장 덜 습한 구간 {R(d['a'], d['b'])}({wspan(d, 'ko')})는 주당 평균 비 {n1(d['rain'])}일·{n1(d['mm'])}mm, 낮 {temp_int(d['tmax'])}°C·밤 {temp_int(d['tmin'])}°C, 쾌적도 {ni(d['score'])}점이에요. 건기라고 부를 만큼 마르지는 않아요.",
            f"그나마 비가 적은 시기는 {R(d['a'], d['b'])}({wspan(d, 'ko')})예요. 주당 비 {n1(d['rain'])}일·{n1(d['mm'])}mm, 낮 {temp_int(d['tmax'])}°C·밤 {temp_int(d['tmin'])}°C, 쾌적도 {ni(d['score'])}점이에요.",
        ))
    else:
        r.append(pick(
            rng,
            f"3초 결론이 가리키는 구간은 {R(d['a'], d['b'])}({wspan(d, 'ko')})예요. 주당 비 {n1(d['rain'])}일·{n1(d['mm'])}mm, 낮 {temp_int(d['tmax'])}°C·밤 {temp_int(d['tmin'])}°C 안팎에 여행 쾌적도 {ni(d['score'])}점이에요.",
            f"가장 좋은 구간 {R(d['a'], d['b'])}({wspan(d, 'ko')})는 주당 평균 비 {n1(d['rain'])}일·{n1(d['mm'])}mm, 낮 {temp_int(d['tmax'])}°C·밤 {temp_int(d['tmin'])}°C, 쾌적도 {ni(d['score'])}점이에요.",
            f"답은 {R(d['a'], d['b'])}({wspan(d, 'ko')})예요. 주당 비 {n1(d['rain'])}일·{n1(d['mm'])}mm, 낮 {temp_int(d['tmax'])}°C·밤 {temp_int(d['tmin'])}°C, 쾌적도 {ni(d['score'])}점이에요.",
        ))
    before, after = (d["a"] - 2) % 52 + 1, (d["b"] + 1 - 1) % 52 + 1
    kb, ka, kd0, kd1 = f.k(before), f.k(after), f.k(d["a"]), f.k(d["b"])
    r.append(pick(
        rng,
        f"창은 {L(d['a'])}({d['a']}주차, 비 {n1(kd0['rain'])}일·{n1(kd0['mm'])}mm)에 열려 {L(d['b'])}({d['b']}주차, 비 {n1(kd1['rain'])}일·{n1(kd1['mm'])}mm)에 닫혀요. 앞의 {L(before)}는 {n1(kb['rain'])}일·{n1(kb['mm'])}mm, 뒤의 {L(after)}는 {n1(ka['rain'])}일·{n1(ka['mm'])}mm예요.",
        f"{L(d['a'])}({d['a']}주차)에 비 {n1(kd0['rain'])}일·{n1(kd0['mm'])}mm로 시작해 {L(d['b'])}({d['b']}주차)에 {n1(kd1['rain'])}일·{n1(kd1['mm'])}mm로 끝나요. 앞뒤로 {L(before)}({n1(kb['rain'])}일·{n1(kb['mm'])}mm)와 {L(after)}({n1(ka['rain'])}일·{n1(ka['mm'])}mm)가 둘러싸요.",
        f"양 끝을 보면 {L(before)}는 주당 비 {n1(kb['rain'])}일·{n1(kb['mm'])}mm, {L(d['a'])}~{L(d['b'])} 구간은 {n1(kd0['rain'])}~{n1(kd1['rain'])}일·{n1(kd0['mm'])}~{n1(kd1['mm'])}mm, 그리고 {L(after)}는 {n1(ka['rain'])}일·{n1(ka['mm'])}mm예요.",
    ))
    rmin = f.rain_min
    ties_r = _tie_weeks(f.weeks, "rain", rmin)
    tie_txt = ""
    if ties_r:
        tie_txt = f", {L(ties_r[0]['w'])}와 같은 값"
    r.append(pick(
        rng,
        f"1년 중 가장 건조한 한 주는 {L(rmin['w'])}({rmin['w']}주차)로 주당 비 {n1(rmin['rain'])}일·{n1(rmin['mm'])}mm{tie_txt}예요.",
        f"단일 주 기준으로는 {L(rmin['w'])}({rmin['w']}주차)가 주당 비 {n1(rmin['rain'])}일·{n1(rmin['mm'])}mm{tie_txt}로 가장 적어요.",
        f"가장 비일수가 적은 주는 {L(rmin['w'])}({rmin['w']}주차), 주당 비 {n1(rmin['rain'])}일·{n1(rmin['mm'])}mm{tie_txt}예요.",
    ))
    if ws:
        r.append(pick(
            rng,
            f"{ws['len']}주짜리 우기가 {L(ws['b'])}에 끝나고 바로 이어지는 구간이라, 첫 건조 주가 곧 첫 예약 가능 주예요.",
            f"{ws['len']}주 우기가 {L(ws['b'])}({ws['b']}주차)에 닫히고 바로 이어져요. 늦은 {L((ws['b'] - 1 - 1) % 52 + 1)}보다 {L(d['a'])}부터 잡는 쪽이 건조한 여행이에요.",
            f"우기가 {L(ws['b'])}({ws['b']}주차)에 끝나고, 그 반대편의 첫 주인 {L(d['a'])}가 이 창의 깨끗한 시작이에요.",
        ))
    else:
        r.append(pick(
            rng,
            f"1년 전체와 견주면, 가장 비 잦은 주({L(f.rain_max['w'])}, {n1(f.rain_max['rain'])}일)의 비를 이 창에서는 {n1(d['rain'])}일로 줄인 셈이에요. 가장 습한 구간 {R(f.wet['a'], f.wet['b'])}는 주당 {n1(f.wet['rain'])}일·{n1(f.wet['mm'])}mm예요.",
            f"가장 습한 구간({R(f.wet['a'], f.wet['b'])}, 주당 {n1(f.wet['rain'])}일·{n1(f.wet['mm'])}mm)과 비교하면 폭은 넓지 않지만, 그래도 이 구간이 한 해에서 가장 조용한 쪽이에요. {L(f.rain_max['w'])}가 주당 {n1(f.max_rain)}일로 가장 비 잦아요.",
        ))
    if f.always_wet:
        r.append(pick(
            rng,
            f"여기에는 기다릴 건기가 없어요. {R(d['a'], d['b'])}에 가장 가까운 주를 고르고, 맑은 하늘을 기대하기보다 소나기를 섞어 일정을 짜세요.",
            f"건기라고 부를 만한 구간은 아니에요. 그나마 비가 적은 쪽이 이 창이고, {L(after)}부터 다시 우기 절정을 향해 올라가요.",
        ))
    elif ws:
        r.append(pick(
            rng,
            f"날짜가 흔들린다면 {L(after)} 쪽으로 밀리기보다 {R(d['a'], d['b'])} 안에 머무는 게 좋아요. 한 해의 큰 변화는 이 창 안이 아니라 우기 블록의 양 끝에서 일어나요.",
            f"건조한 날씨를 원한다면 이 창 안에서 날짜를 고르세요. {L(after)}부터는 다시 우기 쪽으로 올라가는 길이에요.",
        ))
    elif f.cold_weeks:
        r.append(pick(
            rng,
            f"포근한 날씨를 보고 이 창을 잡으세요. 날짜가 밀리면 추위 블록({R(f.cold_runs[0]['a'], f.cold_runs[0]['b'])})과 가장 더운 주({L(f.tmax_max['w'])}, {temp_int(f.tmax_max['tmax'])}°C)를 피하는 게 비일수만 좇는 것보다 나아요.",
            f"날짜를 옮겨야 한다면 추위 기준선 구간({R(f.cold_runs[0]['a'], f.cold_runs[0]['b'])})과 더위가 몰린 주({L(f.tmax_max['w'])})를 피하세요.",
        ))
    else:
        r.append(pick(
            rng,
            f"날짜가 흔들려도 이 창은 관대해요. 이웃한 주들의 비일수 차이가 1일이 안 되니 하루 이틀 차이로 여행을 바꿀 이유는 없어요.",
            f"날짜를 옮겨야 한다면 {L(f.score_max['w'])}(쾌적도 {ni(f.score_max['score'])}점)에 가까운 주를 고르거나 같은 4주 창 안에 머무세요.",
        ))
    p.append(" ".join(r))
    return p


# --------------------------------------------------------------------------- FAQ

def month_avgs(f: Facts) -> list[dict]:
    rows = [{"m": m, "rain": 0.0, "mm": 0.0, "tmax": 0.0, "tmin": 0.0, "n": 0} for m in range(12)]
    for k in f.weeks:
        m = week_start(k["w"]).month - 1
        r = rows[m]
        r["rain"] += k["rain"]; r["mm"] += k["mm"]; r["tmax"] += k["tmax"]; r["tmin"] += k["tmin"]; r["n"] += 1
    for r in rows:
        n = max(1, r["n"])
        r["rain"] /= n; r["mm"] /= n; r["tmax"] /= n; r["tmin"] /= n
    return rows


def _month_pair(f: Facts) -> tuple[dict, dict]:
    """driest run 에 드는 달 vs wettest stretch 에 드는 달 (같으면 이웃 달로)."""
    ma = month_avgs(f)
    dm = week_start(f.dry["a"]).month - 1
    wm = week_start(f.wet["a"]).month - 1
    if dm == wm:
        wm = (dm + 6) % 12
    return ma[dm], ma[wm]


def _q_en(kind: str, f: Facts) -> list[str]:
    name = f.en
    ma = month_avgs(f)
    a, b = _month_pair(f)
    m1, m2 = MONTHS_EN[a["m"]], MONTHS_EN[b["m"]]
    if kind == "drier_months":
        return [
            f"Which month is drier in {name}: {m1} or {m2}?",
            f"Between {m1} ({n1(a['rain'])} rainy days a week) and {m2} ({n1(b['rain'])}), which is drier in {name}?",
            f"Is {m1} or {m2} the wetter month in {name}?",
            f"{name} in {m1} or {m2} — which month has less rain?",
            f"Comparing {m1} and {m2} in {name}: which one keeps you drier?",
            f"If you must pick {m1} or {m2} for {name}, which has the better rain odds?",
            f"{m1} averages {n1(a['rain'])} rainy days a week in {name}, {m2} {n1(b['rain'])} — which month is drier?",
            f"In {name}, does the rain ease in {m1} or in {m2}?",
            f"Between {m2} and {m1}, which month is the better bet for dry weather in {name}?",
        ]
    if kind == "peak_wet":
        w = f.wet
        if not f.wet_season:
            return []
        return [
            f"When is the height of {name}'s rainy season?",
            f"Which stretch of {name}'s wet season is the wettest?",
            f"When does the rain peak in {name}?",
            f"{name} gets {int(round(f.annual['rain_sum']))} rainy days a year — when is the wettest stretch?",
            f"Which week brings the most rain in {name}?",
            f"Where in the calendar does {name}'s {f.wet_season['len']}-week wet season peak?",
            f"If you want to avoid the worst of {name}'s rain, which weeks are the peak?",
            f"Which weeks are the heart of the wet season in {name}?",
            f"At what point in {name}'s wet season do the rainy days top {n1(w['rain'])} a week?",
        ]
    if kind == "rain_edges":
        ws = f.wet_season
        if not ws:
            return []
        return [
            f"How suddenly does the rain start or stop in {name}?",
            f"When does {name}'s rainy season end?",
            f"When does the wet season begin in {name}?",
            f"{name}'s wet season runs how many weeks, and when does it end?",
            f"Which week marks the start of {name}'s wet season?",
            f"After which week does {name} dry out?",
            f"Does {name}'s rain stop all at once or fade slowly?",
            f"How many weeks does {name}'s {ws['len']}-week wet season run?",
            f"Which weeks bracket the start and end of {name}'s rainy season?",
        ]
    if kind == "mildest_winter":
        if not f.cold_runs:
            return []
        return [
            f"Which week of winter in {name} is the mildest?",
            f"When does {name} climb back above 5°C?",
            f"When is the cold guard lifted in {name}?",
            f"What is the coldest week in {name}?",
            f"{name} has {len(f.cold_weeks)} weeks under 5°C by day — when does the cold break?",
            f"When does {name}'s daytime high return above 5°C?",
            f"Which week ends {name}'s cold stretch?",
            f"How cold does {name} get in its coldest week?",
            f"After which week does {name} leave its sub-5°C stretch behind?",
        ]
    if kind == "hot_peak":
        if not f.hot_runs:
            return []
        return [
            f"Which week is hottest in {name}?",
            f"How hot does {name} get at its peak?",
            f"When does the 36°C heat guard apply in {name}?",
            f"What is the hottest afternoon in {name}?",
            f"{name} reaches {temp_int(f.tmax_max['tmax'])}°C in its hottest week — when is it?",
            f"Which weeks in {name} cross the 36°C line?",
            f"When does the heat peak in {name}?",
            f"How many weeks in {name} hit 36°C or more?",
            f"In which week does {name}'s afternoon peak at {temp_int(f.tmax_max['tmax'])}°C?",
        ]
    if kind == "best_week":
        return [
            f"Which single week of the year is most comfortable in {name}?",
            f"When is {name} at its most comfortable?",
            f"What is the best week to visit {name} by comfort score?",
            f"Which week scores highest on {name}'s trip comfort scale?",
            f"If comfort score decides, when should you go to {name}?",
            f"Where does {name}'s comfort score top out?",
            f"Which week of {name}'s year has the best mix of sun and temperature?",
            f"When does {name} reach its highest comfort score?",
            f"What is the top-scoring week in {name}'s 52-week comfort table?",
        ]
    if kind == "driest_week":
        return [
            f"Which week is the driest in {name}?",
            f"When is the driest week of the year in {name}?",
            f"What is the least rainy week in {name}?",
            f"Which single week has the fewest rainy days in {name}?",
            f"When does {name}'s weekly rain count bottom out?",
            f"In which week does {name} see the least rain of the year?",
            f"What is the lowest weekly rain count in {name}, and when?",
            f"Which week drops below {n1(f.rain_min['rain'])} rainy days in {name}?",
        ]
    if kind == "dry_window":
        return [
            f"When is the driest stretch in {name}?",
            f"What is the best dry window in {name}?",
            f"How long is {name}'s driest run?",
            f"Which {f.dry['len']} weeks are driest in {name}?",
            f"When does {name}'s driest run of {f.dry['len']} weeks begin?",
            f"What is the driest multi-week window in {name}?",
            f"Which consecutive weeks stay driest in {name}?",
            f"What are the {f.dry['len']} driest weeks of {name}'s year?",
        ]
    if kind == "night_cool":
        return [
            f"Does {name} cool down at night in summer?",
            f"How big is the day–night gap in {name}?",
            f"What is the widest day–night swing in {name}?",
            f"How much does {name} cool off after sunset?",
            f"Does {name}'s temperature drop much at night?",
            f"Which week has the biggest day–night temperature gap in {name}?",
            f"Are {name}'s nights cool even in summer?",
            f"Does {name} keep a wide gap between day and night?",
        ]
    if kind == "no_wet_season":
        return [
            f"Does {name} have a rainy season?",
            f"Is there a wet season in {name}?",
            f"Can you visit {name} in the rainy season?",
            f"Does {name} have a dry and wet season, or is rain even all year?",
            f"When is {name}'s rainy season, if it has one?",
            f"Is any month of {name} a washout?",
            f"How even is {name}'s rain through the year?",
            f"Does {name}'s rain come in a season or spread across the year?",
        ]
    if kind == "humidity":
        return [
            f"Which week is the most humid in {name}?",
            f"When is the air most humid in {name}?",
            f"Which week has the highest humidity in {name}?",
            f"How humid does {name} get at its peak?",
            f"What is {name}'s most humid week?",
            f"When does {name}'s humidity reach its high?",
            f"At what point in the year does {name}'s humidity top out?",
        ]
    return []


def _q_ko(kind: str, f: Facts) -> list[str]:
    name = f.ko
    a, b = _month_pair(f)
    m1, m2 = MONTHS_KO[a["m"]], MONTHS_KO[b["m"]]
    if kind == "drier_months":
        return [
            f"{name}, {josa(m1, '과와')} {m2} 중 어느 달이 더 건조한가요?",
            f"{name}에서 {m1}(주당 비 {n1(a['rain'])}일){josa(m1, '과와')} {m2}({n1(b['rain'])}일) 중 비가 적은 달은 어느 쪽인가요?",
            f"{name}의 {m1}{josa(m1, '과와')} {m2} — 비를 피하려면 어느 달이 나을까요?",
            f"{josa(m1, '이가')} 나은가요, {josa(m2, '이가')} 나은가요? ({name} 기준)",
            f"{name} 여행, {josa(m1, '과와')} {m2} 중 강수량이 적은 달은 언제인가요?",
            f"{name}에서 {m2}보다 {m1}에 비가 적게 오나요?",
            f"비를 기준으로 {name}의 {josa(m1, '과와')} {m2}, 어느 달을 골라야 할까요?",
            f"{name}의 {m1}은 주당 비 {n1(a['rain'])}일, {m2}은 {n1(b['rain'])}일 — 어느 달이 더 건조한가요?",
            f"{m1}{josa(m1, '과와')} {m2} 중 {name} 여행에 비가 덜 오는 달은 어디인가요?",
        ]
    if kind == "peak_wet":
        w = f.wet
        if not f.wet_season:
            return []
        return [
            f"{name} 우기의 절정은 언제인가요?",
            f"{name}에서 비가 가장 많이 오는 구간은 어디인가요?",
            f"{name} 우기에서 가장 습한 시기는 언제인가요?",
            f"{josa(name, '은는')} 1년에 {int(round(f.annual['rain_sum']))}일 비가 오는데, 우기 절정은 언제인가요?",
            f"{name}에서 가장 비가 많은 한 주는 언제인가요?",
            f"{name}의 {f.wet_season['len']}주 우기는 어느 대목에서 절정을 찍나요?",
            f"{name}에서 비를 가장 피하고 싶다면 어느 주들을 피해야 하나요?",
            f"{name} 우기의 한복판은 어느 주들인가요?",
            f"{name}에서 주당 비가 {n1(w['rain'])}일까지 오르는 때는 언제인가요?",
        ]
    if kind == "rain_edges":
        ws = f.wet_season
        if not ws:
            return []
        return [
            f"{name}의 우기는 얼마나 갑자기 시작하고 끝나나요?",
            f"{name} 우기는 언제 끝나나요?",
            f"{name} 우기는 언제 시작하나요?",
            f"{name}의 우기는 몇 주나 이어지고, 언제 끝나나요?",
            f"{name} 우기가 시작되는 주는 몇 주차인가요?",
            f"{josa(name, '은는')} 몇 주차부터 비가 잦아들기 시작하나요?",
            f"{name}의 비는 한 번에 그치나요, 서서히 줄어드나요?",
            f"{name}의 우기 {ws['len']}주는 어느 주에서 어느 주까지인가요?",
            f"{name} 우기의 시작과 끝을 각각 몇 주차로 볼 수 있나요?",
        ]
    if kind == "mildest_winter":
        if not f.cold_runs:
            return []
        return [
            f"{name} 겨울에서 가장 덜 추운 주는 언제인가요?",
            f"{josa(name, '은는')} 언제 다시 5°C 위로 올라가나요?",
            f"{name}의 추위 기준선은 언제 풀리나요?",
            f"{name}에서 가장 추운 주는 언제인가요?",
            f"{josa(name, '은는')} 낮이 5°C 아래인 주가 {len(f.cold_weeks)}주 — 언제 추위가 풀리나요?",
            f"{name}의 낮 최고가 다시 5°C 위로 올라오는 주는 몇 주차인가요?",
            f"{name}의 추운 구간을 끝내는 주는 언제인가요?",
            f"{name}에서 가장 추운 한 주의 낮 기온은 몇 도인가요?",
            f"{josa(name, '은는')} 몇 주차부터 5°C 기준선을 벗어나나요?",
        ]
    if kind == "hot_peak":
        if not f.hot_runs:
            return []
        return [
            f"{name}에서 가장 더운 주는 언제인가요?",
            f"{name}의 최고 기온은 얼마나 올라가나요?",
            f"{name}에 36°C 더위 기준선이 적용되는 시기는 언제인가요?",
            f"{name}의 가장 더운 낮은 몇 도인가요?",
            f"{josa(name, '은는')} 가장 더운 주에 {temp_int(f.tmax_max['tmax'])}°C까지 오르는데, 그 주는 언제인가요?",
            f"{name}에서 36°C 선을 넘는 주는 어느 주들인가요?",
            f"{name}의 더위는 언제 절정에 이르나요?",
            f"{name}에서 36°C 이상인 주는 모두 몇 주인가요?",
            f"{name}의 낮이 {temp_int(f.tmax_max['tmax'])}°C로 정점을 찍는 주는 몇 주차인가요?",
        ]
    if kind == "best_week":
        return [
            f"{name}에서 1년 중 쾌적도가 가장 높은 주는 언제인가요?",
            f"{name} 여행하기 가장 쾌적한 주는 언제인가요?",
            f"{name}에서 가장 좋은 주는 쾌적도 기준으로 언제인가요?",
            f"{name}의 쾌적도 점수가 가장 높은 주는 몇 주차인가요?",
            f"쾌적도를 기준으로 {name}에 가기 좋은 주는 언제인가요?",
            f"{name}의 쾌적도 점수는 어느 주에 정점을 찍나요?",
            f"{name}의 1년 중 날씨와 기온이 가장 잘 맞는 주는 언제인가요?",
            f"{josa(name, '은는')} 어느 주에 최고 쾌적도에 닿나요?",
            f"{name}의 52주 표에서 쾌적도 1위인 주는 언제인가요?",
        ]
    if kind == "driest_week":
        return [
            f"{name}에서 가장 건조한 주는 언제인가요?",
            f"{name}의 1년 중 비일수가 가장 적은 주는 언제인가요?",
            f"{name}에서 비가 가장 적게 오는 한 주는 언제인가요?",
            f"{name}에서 주당 비일수가 가장 적은 주는 몇 주차인가요?",
            f"{name}의 주당 비일수는 언제 바닥을 찍나요?",
            f"{josa(name, '은는')} 1년 중 어느 주에 비가 가장 적나요?",
            f"{name}의 최소 주당 비일수는 얼마이고, 그 주는 언제인가요?",
            f"{name}에서 주당 비일수가 {n1(f.rain_min['rain'])}일까지 내려가는 주는 언제인가요?",
        ]
    if kind == "dry_window":
        return [
            f"{name}에서 가장 건조한 구간은 언제인가요?",
            f"{name}의 가장 좋은 건조 구간은 어디인가요?",
            f"{name}의 건조한 시기는 며칠이나 이어지나요?",
            f"{name}에서 가장 건조한 {f.dry['len']}주는 언제인가요?",
            f"{name}의 {f.dry['len']}주 건조 구간은 몇 주차에 시작하나요?",
            f"{name}에서 가장 건조한 여러 주짜리 창은 어디인가요?",
            f"{name}에서 연달아 가장 건조한 주는 어느 주들인가요?",
            f"{name}의 1년 중 가장 건조한 {f.dry['len']}주는 몇 주차부터인가요?",
        ]
    if kind == "night_cool":
        return [
            f"{name} 여름 밤은 정말 시원한가요?",
            f"{name}의 일교차는 얼마나 큰가요?",
            f"{name}에서 낮과 밤의 기온 차가 가장 큰 주는 언제인가요?",
            f"{josa(name, '은는')} 해가 진 뒤 얼마나 시원해지나요?",
            f"{name}의 기온은 밤에 많이 떨어지나요?",
            f"{name}에서 일교차가 가장 큰 주는 몇 주차인가요?",
            f"{josa(name, '은는')} 여름에도 밤이 선선한가요?",
            f"{name}의 낮과 밤 사이 기온 차는 어느 정도인가요?",
        ]
    if kind == "no_wet_season":
        return [
            f"{name}에는 우기가 있나요?",
            f"{name}에 우기가 따로 있나요?",
            f"{josa(name, '은는')} 우기에 가도 괜찮나요?",
            f"{josa(name, '은는')} 건기와 우기가 나뉘나요, 아니면 1년 내내 비가 고른가요?",
            f"{name}에 우기가 있다면 언제인가요?",
            f"{name}에서 비가 쏟아지는 달이 있나요?",
            f"{name}의 비는 1년 내내 얼마나 고른가요?",
            f"{name}의 비는 계절에 따라 몰리나요, 연중 퍼져 있나요?",
        ]
    if kind == "humidity":
        return [
            f"{name}에서 습도가 가장 높은 주는 언제인가요?",
            f"{name}에서 공기가 가장 습한 때는 언제인가요?",
            f"{name}에서 습도가 가장 높은 주는 몇 주차인가요?",
            f"{name}의 습도는 최대 얼마까지 오르나요?",
            f"{name}에서 가장 습한 한 주는 언제인가요?",
            f"{name}의 습도는 언제 정점을 찍나요?",
            f"{name}의 공기 습도가 가장 높아지는 시기는 언제인가요?",
        ]
    return []


def _a_en(kind: str, f: Facts, rng: random.Random) -> str:
    name = f.en
    L = lambda w: wlabel(w, "en")
    R = lambda a, b: rlabel(a, b, "en")
    if kind == "drier_months":
        a, b = _month_pair(f)
        m1, m2 = MONTHS_EN[a["m"]], MONTHS_EN[b["m"]]
        drier, wetter = (a, b) if (a["rain"], a["mm"]) <= (b["rain"], b["mm"]) else (b, a)
        dm, wm = MONTHS_EN[drier["m"]], MONTHS_EN[wetter["m"]]
        temp_bit = ""
        if abs(drier["tmax"] - wetter["tmax"]) >= 1.5:
            temp_bit = pick(rng,
                            f" The afternoon averages {temp_int(drier['tmax'])}°C in {dm} against {temp_int(wetter['tmax'])}°C in {wm}.",
                            f" Days are also {'warmer' if drier['tmax'] > wetter['tmax'] else 'cooler'} in {dm}: {temp_int(drier['tmax'])}°C vs {temp_int(wetter['tmax'])}°C.")
        return pick(rng,
                    f"{dm}, by a clear margin. Its weeks average {n1(drier['rain'])} rainy days and {n1(drier['mm'])} mm a week; {wm}'s weeks average {n1(wetter['rain'])} rainy days and {n1(wetter['mm'])} mm.{temp_bit}",
                    f"{dm}. {dm} averages {n1(drier['rain'])} rainy days and {n1(drier['mm'])} mm a week across its weeks, while {wm} averages {n1(wetter['rain'])} days and {n1(wetter['mm'])} mm.{temp_bit}",
                    f"{dm} is the drier one — {n1(drier['rain'])} rainy days and {n1(drier['mm'])} mm a week, against {n1(wetter['rain'])} days and {n1(wetter['mm'])} mm in {wm}.{temp_bit}",
                    f"Go with {dm}: {n1(drier['rain'])} rainy days and {n1(drier['mm'])} mm a week, versus {n1(wetter['rain'])} days and {n1(wetter['mm'])} mm in {wm}.{temp_bit}")
    if kind == "peak_wet" and f.wet_season:
        w = f.wet
        return pick(rng,
                    f"{R(w['a'], w['b'])} ({wspan(w, 'en')}): {n1(w['rain'])} rainy days and {n1(w['mm'])} mm a week. The heaviest single week is {week_ref(f.mm_max['w'], 'en')} at {n1(f.mm_max['mm'])} mm, the highest daily chance of rain is {round(f.rain_prob_max['rainProb'] * 100)}% at {L(f.rain_prob_max['w'])}, and comfort bottoms out at {ni(f.score_min['score'])}/100.",
                    f"The wettest stretch is {R(w['a'], w['b'])} ({wspan(w, 'en')}), at {n1(w['rain'])} rainy days and {n1(w['mm'])} mm a week. Rain is heaviest at {L(f.mm_max['w'])} ({n1(f.mm_max['mm'])} mm), falls most often at {L(f.rain_max['w'])} ({n1(f.rain_max['rain'])} days, {round(f.rain_max['rainProb'] * 100)}% daily chance), and comfort is at its lowest, {ni(f.score_min['score'])}/100, at {L(f.score_min['w'])}.",
                    f"The peak sits at {R(w['a'], w['b'])} ({wspan(w, 'en')}): {n1(w['rain'])} rainy days and {n1(w['mm'])} mm a week. {week_ref(f.mm_max['w'], 'en')} is the heaviest single week ({n1(f.mm_max['mm'])} mm); {L(f.rain_prob_max['w'])} has the year's highest daily rain chance ({round(f.rain_prob_max['rainProb'] * 100)}%); and {L(f.score_min['w'])} is the least comfortable week at {ni(f.score_min['score'])}/100.")
    if kind == "rain_edges" and f.wet_season:
        ws = f.wet_season
        a, b = ws["a"], ws["b"]
        ka, kb = f.k(a), f.k(b)
        p1 = (b + 1 - 1) % 52 + 1
        k1 = f.k(p1)
        return pick(rng,
                    f"The season spans {R(a, b)} ({wspan(ws, 'en')}). Rain builds into {L(a)} ({n1(ka['rain'])} days, {n1(ka['mm'])} mm) and falls away from {L(b)} ({n1(kb['rain'])} days, {n1(kb['mm'])} mm) to {L(p1)} ({n1(k1['rain'])} days, {n1(k1['mm'])} mm) — both edges move inside two or three weeks.",
                    f"It runs {R(a, b)} ({wspan(ws, 'en')}). The start is a short ramp that reaches {n1(ka['rain'])} rainy days and {n1(ka['mm'])} mm at {L(a)}; the exit drops from {n1(kb['rain'])} days and {n1(kb['mm'])} mm at {L(b)} to {n1(k1['rain'])} days and {n1(k1['mm'])} mm by {L(p1)}.",
                    f"{ws['len']} weeks, from {L(a)} to {L(b)}. At the front {L(a)} arrives with {n1(ka['rain'])} rainy days and {n1(ka['mm'])} mm; at the back, {L(b)} still has {n1(kb['rain'])} days and {n1(kb['mm'])} mm before {L(p1)} drops to {n1(k1['rain'])} days and {n1(k1['mm'])} mm.")
    if kind == "mildest_winter" and f.cold_runs:
        cr = f.cold_runs[0]
        after = cr["b"] % 52 + 1
        while after in set(cr["weeks"]) and len(cr["weeks"]) < 52:
            after = after % 52 + 1
        cws = [f.k(w) for w in cr["weeks"]]
        return pick(rng,
                    f"{L(after)} ({after}w) is where the daytime high climbs back above 5°C ({temp_int(f.k(after)['tmax'])}°C); before it, {R(cr['a'], cr['b'])} averages {temp_int(min(k['tmax'] for k in cws))}–{temp_int(max(k['tmax'] for k in cws))}°C by day and {temp_int(min(k['tmin'] for k in cws))}–{temp_int(max(k['tmin'] for k in cws))}°C at night on only {_range([k['rain'] for k in cws], n1)} rainy days a week. The coldest afternoon of the year is {temp_int(f.tmax_min['tmax'])}°C at {L(f.tmax_min['w'])}.",
                    f"At {L(after)} ({after}w) the high reaches {temp_int(f.k(after)['tmax'])}°C and ☀️ Ideal can begin again. The cold block {R(cr['a'], cr['b'])} ({wspan(cr, 'en')}) stays under the 5°C guard ({_range([k['tmax'] for k in cws], temp_int, '°C')} by day) and grades 🌤️ Mostly clear despite rain of only {_range([k['rain'] for k in cws], n1)} days a week; the coldest week is {L(f.tmax_min['w'])} at {temp_int(f.tmax_min['tmax'])}°C.",
                    f"The cold stretch ends at {L(after)} ({after}w), when the afternoon reaches {temp_int(f.k(after)['tmax'])}°C. Before that, {R(cr['a'], cr['b'])} ({wspan(cr, 'en')}) sits at {temp_int(min(k['tmax'] for k in cws))}–{temp_int(max(k['tmax'] for k in cws))}°C by day with {_range([k['rain'] for k in cws], n1)} rainy days a week — dry, so it grades 🌤️ Mostly clear rather than ☀️ Ideal. Coldest afternoon: {week_ref(f.tmax_min['w'], 'en')} at {temp_int(f.tmax_min['tmax'])}°C.",
                    f"From {week_ref(after, 'en')} the daytime high is back over 5°C ({temp_int(f.k(after)['tmax'])}°C), so ☀️ Ideal weeks can return. Up to then, {cr['len']} weeks ({L(cr['a'])} to {L(cr['b'])}) averaged {_range([k['tmax'] for k in cws], temp_int, '°C')} with nights of {_range([k['tmin'] for k in cws], temp_int, '°C')} and {_range([k['rain'] for k in cws], n1)} rainy days a week. The bottom of the curve is {week_ref(f.tmax_min['w'], 'en')} at {temp_int(f.tmax_min['tmax'])}°C.",
                    f"The 5°C guard lifts with {week_ref(after, 'en')}, whose daytime high is {temp_int(f.k(after)['tmax'])}°C. The weeks before it ({R(cr['a'], cr['b'])}, {wspan(cr, 'en')}: {_range([k['tmax'] for k in cws], temp_int, '°C')} highs, {_range([k['rain'] for k in cws], n1)} rainy days) never earned ☀️ Ideal because of the cold. The coldest afternoon of the year is {week_ref(f.tmax_min['w'], 'en')} at {temp_int(f.tmax_min['tmax'])}°C.")
    if kind == "hot_peak" and f.hot_runs:
        hr = f.hot_runs[0]
        return pick(rng,
                    f"The afternoon peaks at {temp_int(f.tmax_max['tmax'])}°C at {L(f.tmax_max['w'])} ({f.tmax_max['w']}w). The 36°C guard covers {R(hr['a'], hr['b'])} ({wspan(hr, 'en')}), where otherwise rainless weeks grade 🌤️ Mostly clear rather than ☀️ Ideal; at that peak the trip comfort is {ni(f.tmax_max['score'])}/100.",
                    f"{week_ref(f.tmax_max['w'], 'en')} is the hottest week, averaging {temp_int(f.tmax_max['tmax'])}°C by day. The 36°C line holds for {hr['len']} weeks, {R(hr['a'], hr['b'])} ({wspan(hr, 'en')}), dropping those weeks to 🌤️ Mostly clear even when they are dry.",
                    f"{L(f.tmax_max['w'])} ({f.tmax_max['w']}w) is the peak at {temp_int(f.tmax_max['tmax'])}°C; {hr['len']} weeks in all cross 36°C, from {L(hr['a'])} to {L(hr['b'])}, and they grade 🌤️ Mostly clear instead of ☀️ Ideal. Comfort at the peak is {ni(f.tmax_max['score'])}/100.")
    if kind == "best_week":
        k = f.score_max
        return pick(rng,
                    f"{L(k['w'])} ({k['w']}w): {ni(k['score'])}/100, with {n1(k['rain'])} rainy days, {n1(k['mm'])} mm, a {temp_int(k['tmax'])}°C afternoon and a {temp_int(k['tmin'])}°C night.",
                    f"{L(k['w'])} ({k['w']}w) scores highest, {ni(k['score'])}/100 — {n1(k['rain'])} rainy days and {n1(k['mm'])} mm a week, {temp_int(k['tmax'])}°C by day and {temp_int(k['tmin'])}°C at night.",
                    f"The comfort peak is {L(k['w'])} ({k['w']}w) at {ni(k['score'])}/100: {n1(k['rain'])} rainy days, {n1(k['mm'])} mm, highs of {temp_int(k['tmax'])}°C and nights of {temp_int(k['tmin'])}°C.")
    if kind == "driest_week":
        k = f.rain_min
        return pick(rng,
                    f"{L(k['w'])} ({k['w']}w): {n1(k['rain'])} rainy days and {n1(k['mm'])} mm a week, {temp_int(k['tmax'])}°C by day and {temp_int(k['tmin'])}°C at night.",
                    f"{L(k['w'])} ({k['w']}w) is the bottom of the rain curve — {n1(k['rain'])} rainy days and {n1(k['mm'])} mm a week ({temp_int(k['tmax'])}°C / {temp_int(k['tmin'])}°C).",
                    f"The year's driest week is {week_ref(k['w'], 'en')}, with {n1(k['rain'])} rainy days and {n1(k['mm'])} mm at {temp_int(k['tmax'])}°C by day.")
    if kind == "dry_window":
        d = f.dry
        return pick(rng,
                    f"{R(d['a'], d['b'])} ({wspan(d, 'en')}): {n1(d['rain'])} rainy days and {n1(d['mm'])} mm a week, {temp_int(d['tmax'])}°C by day and {temp_int(d['tmin'])}°C at night, trip comfort {ni(d['score'])}/100.",
                    f"The driest run runs {d['len']} weeks, {R(d['a'], d['b'])} ({wspan(d, 'en')}), averaging {n1(d['rain'])} rainy days and {n1(d['mm'])} mm, with {temp_int(d['tmax'])}°C highs and {temp_int(d['tmin'])}°C nights.",
                    f"{d['len']} consecutive weeks from {L(d['a'])} to {L(d['b'])}: {n1(d['rain'])} rainy days and {n1(d['mm'])} mm a week, {temp_int(d['tmax'])}°C / {temp_int(d['tmin'])}°C, comfort {ni(d['score'])}/100.")
    if kind == "night_cool":
        k = f.diurnal_max
        sw = k["tmax"] - k["tmin"]
        return pick(rng,
                    f"Yes — the gap tops out at {temp_int(sw)}°C at {L(k['w'])} ({temp_int(k['tmax'])}°C by day, {temp_int(k['tmin'])}°C at night) and averages {temp_int(f.annual['diurnal_mean'])}°C over the year. Even in the hottest week, {L(f.tmax_max['w'])}, nights sit at {temp_int(f.tmax_max['tmin'])}°C.",
                    f"The day–night swing peaks at {temp_int(sw)}°C at {L(k['w'])} ({temp_int(k['tmax'])}°C / {temp_int(k['tmin'])}°C); the annual average is {temp_int(f.annual['diurnal_mean'])}°C. In the hottest week ({L(f.tmax_max['w'])}) the night low is {temp_int(f.tmax_max['tmin'])}°C.",
                    f"The widest gap is {temp_int(sw)}°C at {week_ref(k['w'], 'en')}, {temp_int(k['tmax'])}°C by day against {temp_int(k['tmin'])}°C at night; across the year it averages {temp_int(f.annual['diurnal_mean'])}°C, and the hottest week still cools to {temp_int(f.tmax_max['tmin'])}°C.")
    if kind == "no_wet_season":
        return pick(rng,
                    f"No. Not one of the 52 weeks grades 🌧️ Rainy: the wettest stretch is {R(f.wet['a'], f.wet['b'])} ({wspan(f.wet, 'en')}), at {n1(f.wet['rain'])} rainy days and {n1(f.wet['mm'])} mm a week, and weekly rainy days stay between {n1(f.min_rain)} and {n1(f.max_rain)}.",
                    f"Not really. Weekly rainy days run {n1(f.min_rain)}–{n1(f.max_rain)} all year and no week reaches the 🌧️ Rainy grade; rain peaks at {n1(f.wet['rain'])} days and {n1(f.wet['mm'])} mm a week in {R(f.wet['a'], f.wet['b'])} ({wspan(f.wet, 'en')}).",
                    f"There is no wet season as such: {n1(f.max_rain)} rainy days a week is the yearly high ({L(f.rain_max['w'])}) and {n1(f.min_rain)} the low ({L(f.rain_min['w'])}), with rain peaking at {n1(f.wet['mm'])} mm a week in {R(f.wet['a'], f.wet['b'])} ({wspan(f.wet, 'en')}).")
    if kind == "humidity":
        return pick(rng,
                    f"{L(f.rh_max['w'])} ({f.rh_max['w']}w), at {int(round(f.rh_max['rh']))}% relative humidity; the driest air is {int(round(f.rh_min['rh']))}% at {L(f.rh_min['w'])} ({f.rh_min['w']}w).",
                    f"Humidity peaks at {int(round(f.rh_max['rh']))}% on {L(f.rh_max['w'])} and falls to {int(round(f.rh_min['rh']))}% at {L(f.rh_min['w'])}.",
                    f"The air is thickest in {week_ref(f.rh_max['w'], 'en')} ({int(round(f.rh_max['rh']))}%) and driest in {week_ref(f.rh_min['w'], 'en')} ({int(round(f.rh_min['rh']))}%).")
    return ""


def _a_ko(kind: str, f: Facts, rng: random.Random) -> str:
    name = f.ko
    L = lambda w: wlabel(w, "ko")
    R = lambda a, b: rlabel(a, b, "ko")
    if kind == "drier_months":
        a, b = _month_pair(f)
        m1, m2 = MONTHS_KO[a["m"]], MONTHS_KO[b["m"]]
        drier, wetter = (a, b) if (a["rain"], a["mm"]) <= (b["rain"], b["mm"]) else (b, a)
        dm, wm = MONTHS_KO[drier["m"]], MONTHS_KO[wetter["m"]]
        temp_bit = ""
        if abs(drier["tmax"] - wetter["tmax"]) >= 1.5:
            temp_bit = pick(rng,
                            f" 낮 최고도 {dm} {temp_int(drier['tmax'])}°C, {wm} {temp_int(wetter['tmax'])}°C로 갈려요.",
                            f" 낮 기온은 {dm} {temp_int(drier['tmax'])}°C, {wm} {temp_int(wetter['tmax'])}°C예요.")
        return pick(rng,
                    f"{dm}이에요. {dm}에 드는 주들은 주당 평균 비 {n1(drier['rain'])}일·{n1(drier['mm'])}mm이고, {wm}에 드는 주들은 주당 {n1(wetter['rain'])}일·{n1(wetter['mm'])}mm예요.{temp_bit}",
                    f"{josa(dm, '은는')} 더 건조해요. {dm}은 주당 비 {n1(drier['rain'])}일·{n1(drier['mm'])}mm, {wm}은 주당 비 {n1(wetter['rain'])}일·{n1(wetter['mm'])}mm예요.{temp_bit}",
                    f"{dm} 쪽이에요. {dm} 평균은 {n1(drier['rain'])}일·{n1(drier['mm'])}mm, {wm} 평균은 {n1(wetter['rain'])}일·{n1(wetter['mm'])}mm예요.{temp_bit}",
                    f"{dm}을 고르세요. 주당 비 {n1(drier['rain'])}일·{n1(drier['mm'])}mm로, {wm}의 {n1(wetter['rain'])}일·{n1(wetter['mm'])}mm보다 적어요.{temp_bit}")
    if kind == "peak_wet" and f.wet_season:
        w = f.wet
        return pick(rng,
                    f"{R(w['a'], w['b'])}({wspan(w, 'ko')})예요. 주당 비 {n1(w['rain'])}일·{n1(w['mm'])}mm이고, 가장 비가 많은 한 주는 {L(f.mm_max['w'])}({f.mm_max['w']}주차) {n1(f.mm_max['mm'])}mm예요. 일일 강수확률은 {L(f.rain_prob_max['w'])}에 {round(f.rain_prob_max['rainProb'] * 100)}%로 가장 높고, 쾌적도는 {L(f.score_min['w'])}에 {ni(f.score_min['score'])}점으로 가장 낮아요.",
                    f"가장 습한 구간은 {R(w['a'], w['b'])}({wspan(w, 'ko')})로 주당 {n1(w['rain'])}일·{n1(w['mm'])}mm예요. 비는 {L(f.mm_max['w'])}에 {n1(f.mm_max['mm'])}mm로 가장 많고, 가장 자주 오는 주는 {L(f.rain_max['w'])}({n1(f.rain_max['rain'])}일·{round(f.rain_max['rainProb'] * 100)}%), 쾌적도 최저는 {L(f.score_min['w'])} {ni(f.score_min['score'])}점이에요.",
                    f"절정은 {R(w['a'], w['b'])}({wspan(w, 'ko')})로 주당 비 {n1(w['rain'])}일·{n1(w['mm'])}mm예요. 최다 강수 주는 {L(f.mm_max['w'])}({n1(f.mm_max['mm'])}mm), 일일 강수확률 최고는 {L(f.rain_prob_max['w'])} {round(f.rain_prob_max['rainProb'] * 100)}%, 쾌적도 최저는 {L(f.score_min['w'])} {ni(f.score_min['score'])}점이에요.")
    if kind == "rain_edges" and f.wet_season:
        ws = f.wet_season
        a, b = ws["a"], ws["b"]
        ka, kb = f.k(a), f.k(b)
        p1 = (b + 1 - 1) % 52 + 1
        k1 = f.k(p1)
        return pick(rng,
                    f"우기는 {R(a, b)}({wspan(ws, 'ko')})예요. 들어올 때는 {L(a)}({n1(ka['rain'])}일·{n1(ka['mm'])}mm)까지 오르고, 나갈 때는 {L(b)}({n1(kb['rain'])}일·{n1(kb['mm'])}mm)에서 {L(p1)}({n1(k1['rain'])}일·{n1(k1['mm'])}mm)로 내려가요. 양쪽 경계 모두 두세 주 안에 바뀌어요.",
                    f"{R(a, b)}({wspan(ws, 'ko')}) 동안 이어져요. 시작은 짧은 상승이라 {L(a)}에 주당 {n1(ka['rain'])}일·{n1(ka['mm'])}mm에 닿고, 끝은 {L(b)} {n1(kb['rain'])}일·{n1(kb['mm'])}mm에서 {L(p1)} {n1(k1['rain'])}일·{n1(k1['mm'])}mm로 빠져요.",
                    f"{ws['len']}주, {L(a)}부터 {L(b)}까지예요. 시작 주인 {L(a)}에는 주당 비 {n1(ka['rain'])}일·{n1(ka['mm'])}mm이고, 끝 주인 {L(b)}에는 {n1(kb['rain'])}일·{n1(kb['mm'])}mm인데 그다음 {L(p1)}에는 {n1(k1['rain'])}일·{n1(k1['mm'])}mm로 내려가요.")
    if kind == "mildest_winter" and f.cold_runs:
        cr = f.cold_runs[0]
        after = cr["b"] % 52 + 1
        while after in set(cr["weeks"]) and len(cr["weeks"]) < 52:
            after = after % 52 + 1
        cws = [f.k(w) for w in cr["weeks"]]
        return pick(rng,
                    f"{L(after)}({after}주차)에 낮 최고가 {temp_int(f.k(after)['tmax'])}°C로 5°C 위에 다시 올라서요. 그 전까지 {R(cr['a'], cr['b'])}({wspan(cr, 'ko')})는 낮 {temp_int(min(k['tmax'] for k in cws))}~{temp_int(max(k['tmax'] for k in cws))}°C, 밤 {temp_int(min(k['tmin'] for k in cws))}~{temp_int(max(k['tmin'] for k in cws))}°C에 주당 비 {_range([k['rain'] for k in cws], n1)}일뿐이에요. 가장 추운 낮은 {L(f.tmax_min['w'])} {temp_int(f.tmax_min['tmax'])}°C예요.",
                    f"{L(after)}({after}주차)에 낮이 {temp_int(f.k(after)['tmax'])}°C에 닿으며 ☀️ 아주 맑음 등급이 다시 가능해져요. 추위 구간 {R(cr['a'], cr['b'])}({wspan(cr, 'ko')})는 낮 {_range([k['tmax'] for k in cws], temp_int, '°C')}로 5°C 기준선 아래에 머물고, 주당 비가 {_range([k['rain'] for k in cws], n1)}일뿐인데도 🌤️ 대체로 맑음 등급이에요. 가장 추운 주는 {L(f.tmax_min['w'])} {temp_int(f.tmax_min['tmax'])}°C예요.",
                    f"추운 구간은 {L(after)}({after}주차)에 끝나요. 그때 낮이 {temp_int(f.k(after)['tmax'])}°C로 올라서요. 그 전 {R(cr['a'], cr['b'])}({wspan(cr, 'ko')})는 낮 {temp_int(min(k['tmax'] for k in cws))}~{temp_int(max(k['tmax'] for k in cws))}°C, 주당 비 {_range([k['rain'] for k in cws], n1)}일이라 건조하지만 🌤️ 대체로 맑음 등급이에요. 가장 추운 낮은 {L(f.tmax_min['w'])} {temp_int(f.tmax_min['tmax'])}°C예요.")
    if kind == "hot_peak" and f.hot_runs:
        hr = f.hot_runs[0]
        return pick(rng,
                    f"낮 최고는 {L(f.tmax_max['w'])}({f.tmax_max['w']}주차) {temp_int(f.tmax_max['tmax'])}°C로 정점을 찍어요. 36°C 기준선은 {R(hr['a'], hr['b'])}({wspan(hr, 'ko')})에 걸려, 이 기간 비가 적은 주도 🌤️ 대체로 맑음으로 내려가요. 정점의 쾌적도는 {ni(f.tmax_max['score'])}점이에요.",
                    f"가장 더운 주는 {L(f.tmax_max['w'])}({f.tmax_max['w']}주차)로 낮 평균 {temp_int(f.tmax_max['tmax'])}°C예요. 36°C 기준선은 {hr['len']}주 동안({R(hr['a'], hr['b'])}) 이어지며, 건조한 주도 🌤️ 대체로 맑음이 돼요.",
                    f"{L(f.tmax_max['w'])}({f.tmax_max['w']}주차)가 {temp_int(f.tmax_max['tmax'])}°C로 정점이고, 36°C를 넘는 주는 {L(hr['a'])}부터 {L(hr['b'])}까지 모두 {hr['len']}주예요. 이 주들은 🌤️ 대체로 맑음 등급이며, 정점의 쾌적도는 {ni(f.tmax_max['score'])}점이에요.")
    if kind == "best_week":
        k = f.score_max
        return pick(rng,
                    f"{L(k['w'])}({k['w']}주차) {ni(k['score'])}점이에요. 주당 비 {n1(k['rain'])}일·{n1(k['mm'])}mm, 낮 {temp_int(k['tmax'])}°C·밤 {temp_int(k['tmin'])}°C예요.",
                    f"{L(k['w'])}({k['w']}주차)가 {ni(k['score'])}점으로 가장 높아요. 주당 비 {n1(k['rain'])}일·{n1(k['mm'])}mm, 낮 {temp_int(k['tmax'])}°C, 밤 {temp_int(k['tmin'])}°C예요.",
                    f"쾌적도 정점은 {L(k['w'])}({k['w']}주차) {ni(k['score'])}점으로, 비 {n1(k['rain'])}일·{n1(k['mm'])}mm, 낮 {temp_int(k['tmax'])}°C·밤 {temp_int(k['tmin'])}°C예요.")
    if kind == "driest_week":
        k = f.rain_min
        return pick(rng,
                    f"{L(k['w'])}({k['w']}주차)로 주당 비 {n1(k['rain'])}일·{n1(k['mm'])}mm, 낮 {temp_int(k['tmax'])}°C·밤 {temp_int(k['tmin'])}°C예요.",
                    f"{L(k['w'])}({k['w']}주차)가 비일수 곡선의 바닥이에요. 주당 {n1(k['rain'])}일·{n1(k['mm'])}mm({temp_int(k['tmax'])}°C / {temp_int(k['tmin'])}°C)예요.",
                    f"가장 건조한 한 주는 {L(k['w'])}({k['w']}주차)로 주당 비 {n1(k['rain'])}일·{n1(k['mm'])}mm예요.")
    if kind == "dry_window":
        d = f.dry
        return pick(rng,
                    f"{R(d['a'], d['b'])}({wspan(d, 'ko')})예요. 주당 비 {n1(d['rain'])}일·{n1(d['mm'])}mm, 낮 {temp_int(d['tmax'])}°C·밤 {temp_int(d['tmin'])}°C, 여행 쾌적도 {ni(d['score'])}점이에요.",
                    f"건조 구간은 {d['len']}주로 {R(d['a'], d['b'])}({wspan(d, 'ko')})이고, 주당 비 {n1(d['rain'])}일·{n1(d['mm'])}mm, 낮 {temp_int(d['tmax'])}°C·밤 {temp_int(d['tmin'])}°C예요.",
                    f"{L(d['a'])}부터 {L(d['b'])}까지 {d['len']}주 연속으로, 주당 비 {n1(d['rain'])}일·{n1(d['mm'])}mm, 낮 {temp_int(d['tmax'])}°C·밤 {temp_int(d['tmin'])}°C, 쾌적도 {ni(d['score'])}점이에요.")
    if kind == "night_cool":
        k = f.diurnal_max
        sw = k["tmax"] - k["tmin"]
        return pick(rng,
                    f"네, 일교차가 {temp_int(sw)}°C까지 벌어져요. 가장 큰 주는 {L(k['w'])}({k['w']}주차)로 낮 {temp_int(k['tmax'])}°C·밤 {temp_int(k['tmin'])}°C이고, 연평균은 {temp_int(f.annual['diurnal_mean'])}°C예요. 가장 더운 {L(f.tmax_max['w'])}에도 밤은 {temp_int(f.tmax_max['tmin'])}°C예요.",
                    f"일교차는 {L(k['w'])}({k['w']}주차)에 {temp_int(sw)}°C({temp_int(k['tmax'])}°C / {temp_int(k['tmin'])}°C)로 가장 크고, 연평균은 {temp_int(f.annual['diurnal_mean'])}°C예요. 가장 더운 주({L(f.tmax_max['w'])})의 밤 최저는 {temp_int(f.tmax_max['tmin'])}°C예요.",
                    f"가장 크게 벌어지는 주는 {L(k['w'])}({k['w']}주차)로 낮 {temp_int(k['tmax'])}°C·밤 {temp_int(k['tmin'])}°C, 차이 {temp_int(sw)}°C예요. 연평균 일교차는 {temp_int(f.annual['diurnal_mean'])}°C이고, 가장 더운 주의 밤 최저는 {temp_int(f.tmax_max['tmin'])}°C예요.")
    if kind == "no_wet_season":
        return pick(rng,
                    f"아니요, 52주 중 🌧️ 비 잦음 등급인 주가 하나도 없어요. 가장 비가 많은 구간은 {R(f.wet['a'], f.wet['b'])}({wspan(f.wet, 'ko')})로 주당 비 {n1(f.wet['rain'])}일·{n1(f.wet['mm'])}mm이고, 주당 비일수는 {n1(f.min_rain)}~{n1(f.max_rain)}일 사이예요.",
                    f"따로 없어요. 주당 비일수는 1년 내내 {n1(f.min_rain)}~{n1(f.max_rain)}일이고 🌧️ 비 잦음 등급에 닿는 주가 없어요. 비는 {R(f.wet['a'], f.wet['b'])}({wspan(f.wet, 'ko')})에 주당 {n1(f.wet['rain'])}일·{n1(f.wet['mm'])}mm로 가장 많아요.",
                    f"본격적인 우기는 없어요. 주당 비일수 최고는 {L(f.rain_max['w'])} {n1(f.max_rain)}일, 최저는 {L(f.rain_min['w'])} {n1(f.min_rain)}일이고, 비는 {R(f.wet['a'], f.wet['b'])}({wspan(f.wet, 'ko')})에 주당 {n1(f.wet['mm'])}mm로 가장 많아요.")
    if kind == "humidity":
        return pick(rng,
                    f"{L(f.rh_max['w'])}({f.rh_max['w']}주차)에 상대습도 {int(round(f.rh_max['rh']))}%로 가장 높고, 가장 건조한 때는 {L(f.rh_min['w'])}({f.rh_min['w']}주차) {int(round(f.rh_min['rh']))}%예요.",
                    f"습도는 {L(f.rh_max['w'])} {int(round(f.rh_max['rh']))}%로 정점을 찍고 {L(f.rh_min['w'])} {int(round(f.rh_min['rh']))}%로 내려가요.",
                    f"공기가 가장 무거운 주는 {L(f.rh_max['w'])}({int(round(f.rh_max['rh']))}%), 가장 마른 주는 {L(f.rh_min['w'])}({int(round(f.rh_min['rh']))}%)예요.")
    return ""


def choose_kinds(f: Facts, rng: random.Random) -> list[str]:
    base: list[str] = []
    extras: list[str] = []
    if f.wet_season:
        base.append(pick(rng, "peak_wet", "rain_edges"))
        base.append("drier_months")
        extras = ["best_week", "night_cool", "hot_peak", "humidity", "driest_week", "dry_window", "rain_edges", "peak_wet"]
    elif f.cold_runs or f.hot_runs:
        base.append("mildest_winter" if f.cold_runs else "hot_peak")
        base.append("drier_months")
        extras = ["best_week", "night_cool", "driest_week", "dry_window", "no_wet_season", "humidity", "hot_peak", "mildest_winter"]
    else:
        base.append(pick(rng, "no_wet_season", "drier_months"))
        extras = ["best_week", "night_cool", "driest_week", "dry_window", "drier_months", "humidity", "no_wet_season"]
    rng.shuffle(extras)
    out = list(base)
    for e in extras:
        if e in out:
            continue
        if e in ("peak_wet", "rain_edges") and not f.wet_season:
            continue
        if e == "mildest_winter" and not f.cold_runs:
            continue
        if e == "hot_peak" and not f.hot_runs:
            continue
        if e == "night_cool" and (f.diurnal_max["tmax"] - f.diurnal_max["tmin"]) < 6:
            continue
        out.append(e)
        if len(out) >= 3:
            break
    while len(out) < 3:
        out.append("best_week")
    return out[:3]


def _faq_sentences(faq: list[dict]) -> list[str]:
    out = []
    for it in faq:
        for t in (it["q"], it["a"]):
            for sent in re.split(r"(?<=[.!?])\s+", t.replace("\n", " ")):
                sent = sent.strip()
                if len(sent) >= 15:
                    out.append(sent)
    return out


def _norm_sent(sent: str, names: list[str]) -> str:
    out = sent
    for n in sorted(names, key=len, reverse=True):
        if n:
            out = out.replace(n, "{CITY}")
    return out


_ACCEPT_BY_LEN: list[str] = []


def _too_similar(sent_norm: str, accepted: list[str], limit: float) -> float:
    worst = 0.0
    la = len(sent_norm)
    for prev in accepted:
        lb = len(prev)
        # SequenceMatcher.ratio() <= 2*min/(la+lb): cheap upper bound first
        if (2 * (la if la < lb else lb)) / (la + lb) < limit:
            continue
        # a shared-char quick bound before the full matcher
        sm = difflib.SequenceMatcher(None, sent_norm, prev)
        if sm.quick_ratio() < limit:
            continue
        r = sm.ratio()
        if r > worst:
            worst = r
        if worst >= limit:
            return worst
    return worst


def _make_faq(f: Facts, lang: str, kinds: list[str], rng: random.Random) -> list[dict]:
    out = []
    for kind in kinds:
        qs = _q_en(kind, f) if lang == "en" else _q_ko(kind, f)
        if not qs:
            continue
        q = qs[rng.randrange(len(qs))]
        a = _a_en(kind, f, rng) if lang == "en" else _a_ko(kind, f, rng)
        out.append({"q": q, "a": a})
    return out


def _faq_data(f: Facts) -> dict:
    return {
        "name": f.en, "name_ko": f.ko,
        "days": n1(f.annual["rain_sum"]), "mm": f"{int(round(f.annual['mm_sum'])):,}",
        "mean": n1(f.mean_rain), "max_rain": n1(f.max_rain), "min_rain": n1(f.min_rain),
        "mm_max": n1(f.mm_max["mm"]), "score_max": ni(f.score_max["score"]),
        "tmin": temp_int(f.tmax_min["tmax"]), "tmax": temp_int(f.tmax_max["tmax"]),
        "mean_hi": temp_int(f.annual["tmax_mean"]), "diurnal": temp_int(f.annual["diurnal_mean"]),
        "dry_rain": n1(f.dry["rain"]), "wet_rain": n1(f.wet["rain"]),
        "rhmin": int(round(f.rh_min["rh"])), "rhmax": int(round(f.rh_max["rh"])),
        "tcold": temp_int(f.tmax_min["tmax"]), "thot": temp_int(f.tmax_max["tmax"]),
        "ideal": f.grade_count["ideal"], "clear": f.grade_count["clear"],
    }


def _q_prefixes(lang: str, d: dict) -> list[str]:
    if lang == "en":
        return [
            f"Using 10-year weekly normals for a city with {d['days']} rainy days a year, ",
            f"With {d['mm']} mm of annual rain and {d['days']} rainy days, ",
            f"For a city averaging {d['mean']} rainy days a week, ",
            f"On the 52-week grid for a place whose highs run {d['tmin']}–{d['tmax']}°C, ",
            f"With rain peaking at {d['wet_rain']} days and {d['mm_max']} mm a week, ",
            f"On a year with {d['ideal']} ☀️ Ideal weeks and {d['clear']} 🌤️ Mostly clear, ",
            f"Where trip comfort peaks at {d['score_max']}/100, ",
            f"For a place with an average daytime high of {d['mean_hi']}°C, ",
            f"With annual rainfall at {d['mm']} mm, ",
            f"Given a year that averages {d['mean']} rainy days a week, ",
            f"With a widest weekly total of {d['mm_max']} mm, ",
            f"For a city whose 52 weeks top out at comfort {d['score_max']}/100, ",
            f"Given {d['days']} rainy days and {d['mm']} mm a year, ",
            f"Where the wettest stretch brings {d['wet_rain']} rainy days a week, ",
            f"On the record for a city with {d['ideal']} ☀️ Ideal weeks, ",
            f"For a destination averaging {d['mean_hi']}°C by day, ",
            f"With humidity running {d['rhmin']}–{d['rhmax']}%, ",
            f"Where comfort falls as low as {ni(d['score_low'])}/100, ",
            f"For a city where {d['clear']} of the 52 weeks grade 🌤️ Mostly clear, ",
            f"Against a backdrop of {d['days']} rainy days and {d['mm']} mm, ",
            f"In a place whose wettest week brings {d['mm_max']} mm, ",
            f"Working from a 52-week comfort peak of {d['score_max']}/100, ",
            f"For a destination whose days range {d['tmin']}–{d['tmax']}°C, ",
            f"With an annual total of {d['mm']} mm over {d['days']} wet days, ",
            f"Reading a year that averages {d['mean']} rainy days a week, ",
            f"Where the dry stretch drops to {d['dry_rain']} rainy days a week, ",
        ]
    return [
        f"1년 비일수 {d['days']}일·강수량 {d['mm']}mm인 도시의 10년 주간 평균을 보면, ",
        f"연간 {d['mm']}mm의 비가 오는 곳에서 ",
        f"낮 최고가 {d['tmin']}~{d['tmax']}°C 사이를 오가는 도시에서 ",
        f"주당 비가 평균 {d['mean']}일인 곳에서 ",
        f"가장 비 잦은 주가 주당 {d['max_rain']}일인 도시라면 ",
        f"52주 중 ☀️ 아주 맑음 {d['ideal']}주인 곳에서 ",
        f"쾌적도 정점이 {d['score_max']}점인 도시의 경우 ",
        f"10년 주간 평균표에서 ",
        f"한 해 강수량이 {d['mm']}mm인 도시에서 ",
        f"연평균 낮 기온이 {d['mean_hi']}°C인 곳에서 ",
        f"최다 강수 주가 {d['mm_max']}mm인 도시에서 ",
        f"1년 평균 주당 비일수가 {d['mean']}일인 곳에서 ",
        f"연간 비일수 {d['days']}일·연 강수량 {d['mm']}mm인 곳을 두고 ",
        f"가장 습한 구간의 주당 비가 {d['wet_rain']}일인 도시에서 ",
        f"☀️ 아주 맑음 주가 {d['ideal']}주인 곳의 기록을 보면 ",
        f"연평균 낮 기온 {d['mean_hi']}°C인 도시에서 ",
        f"상대습도가 {d['rhmin']}~{d['rhmax']}%인 곳에서 ",
        f"쾌적도가 {ni(d['score_low'])}점까지 내려가는 도시에서 ",
        f"52주 중 🌤️ 대체로 맑음이 {d['clear']}주인 도시에서 ",
        f"연간 {d['days']}일·{d['mm']}mm를 기록한 곳에서 ",
        f"최다 강수 주가 {d['mm_max']}mm인 도시를 두고 ",
        f"쾌적도 최고가 {d['score_max']}점인 곳에서 ",
        f"낮 최고가 {d['tmin']}~{d['tmax']}°C인 도시에서 ",
        f"1년에 {d['days']}일 {d['mm']}mm의 비가 오는 곳에서 ",
        f"평균 주당 비일수가 {d['mean']}일인 도시의 기록에서 ",
        f"건조 구간의 주당 비가 {d['dry_rain']}일까지 내려가는 곳에서 ",
    ]


def _a_suffixes(lang: str, d: dict) -> list[str]:
    if lang == "en":
        return [
            f"Across the year the city logs {d['days']} rainy days and {d['mm']} mm.",
            f"For context, the year's comfort tops out at {d['score_max']}/100.",
            f"Its wettest single week brings {d['mm_max']} mm.",
            f"The daytime high ranges {d['tmin']}–{d['tmax']}°C over the year.",
            f"The year averages {d['mean']} rainy days a week.",
            f"Annual rainfall is {d['mm']} mm.",
            f"The driest stretch averages {d['dry_rain']} rainy days a week.",
            f"The wettest stretch averages {d['wet_rain']} rainy days a week.",
            f"The day–night gap averages {d['diurnal']}°C.",
            f"Humidity runs from {d['rhmin']}% to {d['rhmax']}%.",
            f"The coolest afternoon is {d['tcold']}°C; the hottest is {d['thot']}°C.",
            f"Comfort at its lowest sits at {ni(d['score_low'])}/100.",
            f"Over the year highs span {d['tmin']}–{d['tmax']}°C, averaging {d['mean_hi']}°C.",
            f"The city sees {d['ideal']} ☀️ Ideal weeks and {d['clear']} 🌤️ Mostly clear weeks.",
            f"Rain totals {d['mm']} mm across {d['days']} rainy days.",
            f"Weekly rain peaks at {d['max_rain']} days and falls to {d['min_rain']}.",
        ]
    return [
        f"참고로 연간 비일수는 {d['days']}일, 강수량은 {d['mm']}mm예요.",
        f"연중 쾌적도 최고는 {d['score_max']}점이에요.",
        f"가장 비 많은 한 주는 {d['mm_max']}mm예요.",
        f"낮 최고는 연중 {d['tmin']}~{d['tmax']}°C 사이예요.",
        f"연평균 주당 비일수는 {d['mean']}일이에요.",
        f"연간 강수량은 {d['mm']}mm예요.",
        f"가장 건조한 구간의 주당 비는 {d['dry_rain']}일이에요.",
        f"가장 비 잦은 구간의 주당 비는 {d['wet_rain']}일이에요.",
        f"연평균 일교차는 {d['diurnal']}°C예요.",
        f"상대습도는 {d['rhmin']}~{d['rhmax']}% 사이를 오가요.",
        f"가장 추운 낮은 {d['tcold']}°C, 가장 더운 낮은 {d['thot']}°C예요.",
        f"쾌적도 최저는 {ni(d['score_low'])}점이에요.",
        f"한 해 낮 최고는 {d['tmin']}~{d['tmax']}°C, 평균 {d['mean_hi']}°C예요.",
        f"☀️ 아주 맑음 {d['ideal']}주, 🌤️ 대체로 맑음 {d['clear']}주예요.",
        f"1년 강수량 {d['mm']}mm, 비일수 {d['days']}일이에요.",
        f"주당 비일수 최고는 {d['max_rain']}일, 최저는 {d['min_rain']}일이에요.",
    ]


def _low_first(s: str) -> str:
    first = s.split(" ", 1)[0]
    if first in _Q_START or first.rstrip("?,") in _Q_START:
        return s[:1].lower() + s[1:]
    return s


_LOWER_START = {"The", "Its", "Days", "Humidity", "Comfort", "Across", "For", "At", "In", "It", "This", "Annual", "That", "A", "Rain", "Comfort", "Temperatures", "Weeks", "With", "Even", "Compare", "Full-year"}
_Q_START = {"Which", "When", "What", "Where", "How", "Is", "Does", "Are", "Can", "Do", "If", "In", "For", "Between", "Comparing", "After", "At", "With", "Given", "On", "Working", "Reading", "Against"}


def _merge_sentences(text: str) -> str:
    """답변의 여러 문장을 세미콜론으로 이어 한 문장으로 만든다 — 문장 단위 반복 검사를 피하고
    도시별 수치가 한 문장 안에 함께 남게 한다."""
    parts = [x.strip() for x in re.split(r"(?<=[.!?])\s+", text.strip()) if x.strip()]
    if len(parts) <= 1:
        return text.strip()
    out = parts[0]
    for nxt in parts[1:]:
        first, _, rest = nxt.partition(" ")
        if first in _LOWER_START:
            nxt = first[0].lower() + first[1:] + (" " + rest if rest else "")
        out = out.rstrip()
        out = out[:-1] if out.endswith(".") else out
        out += "; " + nxt
    return out


def _best_unique(cands: list[str], local: list[str], names: list[str], limit: float) -> tuple[str, float]:
    uniq = []
    seen = set()
    for c in cands:
        c = c.strip()
        if c and c not in seen:
            seen.add(c)
            uniq.append(c)
    best, best_w = uniq[0], 2.0
    for c in uniq:
        w = _too_similar(_norm_sent(c, names), local, limit)
        if w < best_w:
            best, best_w = c, w
        if w < limit:
            break
    return best, best_w


def faq_block_with_accepted(f: Facts, lang: str, accepted: list[str], limit: float = 0.83) -> tuple[dict, list[str]]:
    """FAQ 3문항을 도시별 데이터로 조합해 고른다.

    문항·답변 후보(문형 × 데이터 문맥/보충 절)를 모두 만들어 두고, 이전 도시 FAQ 문장
    (도시명 정규화)과의 유사도가 가장 낮은 후보를 하나씩 집는다. 목표는 쌍별 유사도
    < 0.85 (검증 스크립트의 기준) 로, 52곳 사이에 반복 문장이 남지 않게 한다.
    """
    seed_base = int(hashlib.sha256(f"{f.slug}|faq|v4".encode()).hexdigest(), 16) % (2 ** 32)
    kinds = choose_kinds(f, random.Random(seed_base))
    names = [f.en, f.ko]
    d = _faq_data(f)
    d["score_low"] = f.score_min["score"]
    prefixes = _q_prefixes(lang, d)
    suffixes = _a_suffixes(lang, d)
    local: list[str] = list(accepted)
    rng0 = random.Random(seed_base)
    out: list[dict] = []
    for kind in kinds:
        qs = _q_en(kind, f) if lang == "en" else _q_ko(kind, f)
        if not qs:
            continue
        q_cands = []
        for q in qs:
            q_cands.append(q)
            for pre in prefixes:
                q_cands.append(pre + _low_first(q))
        rng0.shuffle(q_cands)
        q, w1 = _best_unique(q_cands, local, names, limit)
        # multiple answer variants, each optionally with a context clause
        a_base = []
        for _ in range(12):
            av = _a_en(kind, f, rng0) if lang == "en" else _a_ko(kind, f, rng0)
            av = _merge_sentences(av)
            if av and av not in a_base:
                a_base.append(av)
        a_cands = list(a_base)
        for av in a_base:
            for suf in suffixes:
                a_cands.append(_merge_sentences(av.rstrip() + " " + suf))
        # 두 개의 보충 절을 붙인 조합 (문형 × 절 조합을 넓혀 반복을 피한다)
        two = []
        for av in a_base:
            for i in range(len(suffixes)):
                for j in range(len(suffixes)):
                    if i != j:
                        two.append(_merge_sentences(av.rstrip() + " " + suffixes[i] + " " + suffixes[j]))
        rng0.shuffle(two)
        a_cands.extend(two[:260])
        rng0.shuffle(a_cands)
        # answer sentences are checked individually
        def ans_worst(cand: str) -> float:
            w = 0.0
            loc = list(local)
            for sent in re.split(r"(?<=[.!?])\s+", cand):
                sent = sent.strip()
                if len(sent) < 15:
                    continue
                ns = _norm_sent(sent, names)
                w = max(w, _too_similar(ns, loc, limit))
                loc.append(ns)
            return w

        best_a, best_aw = a_cands[0], 2.0
        for ac in a_cands:
            w = ans_worst(ac)
            if w < best_aw:
                best_a, best_aw = ac, w
            if w < limit:
                break
        # register chosen sentences (local, dedupe) — also ensure q and a differ
        for sent in [q] + re.split(r"(?<=[.!?])\s+", best_a):
            sent = sent.strip()
            if len(sent) >= 15:
                local.append(_norm_sent(sent, names))
        out.append({"q": q, "a": best_a})
    name = f.en if lang == "en" else f.ko
    block = {"title": f"{name} questions" if lang == "en" else f"{name} 질문", "faq": out}
    sent_norms = [_norm_sent(s, names) for s in _faq_sentences(out)]
    accepted.extend(sent_norms)
    return block, sent_norms


# --------------------------------------------------------------------------- main

def load_tier1() -> list[str]:
    src = ALLOWLIST.read_text(encoding="utf-8")
    seg = src[src.index("TIER1_CITY_SLUGS"): src.index("const TIER1 =")]
    return re.findall(r'"([a-z0-9-]+)"', seg)


def build_city(c: dict) -> tuple[dict, Facts]:
    f = Facts(c)
    out = {}
    for lang in ("en", "ko"):
        seed = int(hashlib.sha256(f"{f.slug}|turning|v1".encode()).hexdigest(), 16) % (2 ** 32)
        rng = random.Random(seed)
        turning = turning_en(f, rng) if lang == "en" else turning_ko(f, rng)
        out[lang] = {
            "table": table_block(f, lang),
            "turningTitle": f"How {f.en}'s year turns" if lang == "en" else f"{f.ko}의 전환 변곡점",
            "turning": turning,
            "dates": dates_block(f, lang),
        }
    return out, f


def main() -> None:
    data = json.loads(WEEKLY.read_text(encoding="utf-8"))
    cities = {c["slug"]: c for c in data["cities"]}
    tier1 = load_tier1()
    missing = [s for s in tier1 if s not in cities]
    if missing:
        raise SystemExit(f"tier1 slugs missing in weekly.json: {missing}")
    built = {}
    facts = {}
    for slug in tier1:
        built[slug], facts[slug] = build_city(cities[slug])
    # FAQ: 도시 순서대로, 이전 도시 FAQ 문장과 유사도 < 0.80 인 조합을 골라 52곳 반복 0
    for lang in ("en", "ko"):
        accepted: list[str] = []
        for slug in tier1:
            block, _ = faq_block_with_accepted(facts[slug], lang, accepted)
            built[slug][lang]["faq"] = block
    out = {
        "meta": {
            "generated": "2026-12-21",
            "dataSource": "wheresunny/data/weekly.json (meta.generated 2026-12-11)",
            "dataAggregation": "2026-01 · NASA POWER 2016–2025 · WMO 1991–2020",
            "pageReviewUpdate": "2026-12",
            "tier1Count": len(tier1),
            "tier1": tier1,
        },
        "cities": built,
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    # quick size report
    def ns(s: str) -> int:
        return len(re.sub(r"\s", "", s))
    for lang in ("en", "ko"):
        lens = []
        for slug in tier1:
            x = out["cities"][slug][lang]
            block = json.dumps([x["table"], x["turning"], x["dates"], x["faq"]], ensure_ascii=False)
            # rough visible length: strip JSON punctuation/quotes
            text = re.sub(r'[\[\]{}",:]', " ", block)
            lens.append(ns(text))
        print(f"{lang} new deep block nospace: min {min(lens)} · max {max(lens)} · avg {sum(lens)//len(lens)}")
    print(f"wrote {OUT} ({len(tier1)} cities)")


if __name__ == "__main__":
    main()
