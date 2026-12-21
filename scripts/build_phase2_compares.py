#!/usr/bin/env python3
"""WhereSunny Phase 2 — 보호 비교 16쌍 EN/KO SSR 심층 본문 생성기.

`wheresunny/lib/seo-allowlist.ts`의 PROTECTED_COMPARE_PAIRS 16쌍을 대표 주차
(`canonicalCompare`: 건조기가 먼저 시작하는 도시의 dry.a)에서 비교한다. 모든 수치는
`wheresunny/data/weekly.json`에서 계산하며, 출력은 `wheresunny/data/phase2-compares.json`.

실행: python3 wheresunny/scripts/build_phase2_compares.py
"""
from __future__ import annotations

import hashlib
import json
import random
import re
from datetime import timedelta
from pathlib import Path

import build_phase2_cities as B

ROOT = Path(__file__).resolve().parent.parent
WEEKLY = ROOT / "data" / "weekly.json"
ALLOWLIST = ROOT / "lib" / "seo-allowlist.ts"
OUT = ROOT / "data" / "phase2-compares.json"

MINUS = B.MINUS


def week_dates(w: int, lang: str) -> str:
    s = B.week_start(w)
    e = s + timedelta(days=6)
    if lang == "en":
        if s.month == e.month:
            return f"{B.MONTHS_EN[s.month - 1]} {s.day}–{e.day}"
        return f"{B.MONTHS_EN[s.month - 1]} {s.day} – {B.MONTHS_EN[e.month - 1]} {e.day}"
    if s.month == e.month:
        return f"{s.month}월 {s.day}~{e.day}일"
    return f"{s.month}월 {s.day}일 ~ {e.month}월 {e.day}일"


def week_title(w: int, lang: str) -> str:
    m = B.week_start(w).month - 1
    n = B.week_of_month(w)
    return f"{B.MONTHS_EN[m]} Week {n}" if lang == "en" else f"{B.MONTHS_KO[m]} {n}주차"


def week_long(w: int, lang: str) -> str:
    if lang == "en":
        return f"{B.wlabel(w, 'en')} (w{w}, {week_dates(w, 'en')})"
    return f"{B.wlabel(w, 'ko')}({w}주차, {week_dates(w, 'ko')})"


def pct(x: float) -> int:
    return round(x * 100)


def t1(x: float) -> str:
    v = B.half_up(x, 1)
    txt = f"{abs(v):.1f}"
    return f"{MINUS}{txt}" if v < 0 else txt


def pick(rng: random.Random, *opts):
    return opts[rng.randrange(len(opts))]


def josa(word: str, kind: str) -> str:
    return B.josa(word, kind)


class CFacts:
    def __init__(self, c: dict):
        self.c = c
        self.slug = c["slug"]
        self.f = B.Facts(c)
        self.en = c["en"]
        self.ko = c["ko"]
        self.weeks = c["weeks"]
        cl = c.get("climate") or {}
        # WMO 1991–2020 station normals for the "Year" row (same figures the compare page shows)
        self.annual_rain = cl.get("annual") if cl.get("annual") is not None else sum(k["rain"] for k in self.weeks)
        self.annual_mm = cl.get("precipAnnual") if cl.get("precipAnnual") is not None else sum(k["mm"] for k in self.weeks)
        self.grades = [B.week_grade(k) for k in self.weeks]
        self.wet_count = sum(1 for g in self.grades if g == "wet")
        self.ideal_weeks = [i + 1 for i, g in enumerate(self.grades) if g == "ideal"]
        self.dry = self.f.dry
        self.wet = self.f.wet
        self.mm_max = self.f.mm_max
        self.tmax_mean = sum(k["tmax"] for k in self.weeks) / 52
        self.tmin_mean = sum(k["tmin"] for k in self.weeks) / 52
        self.station = cl.get("station") or ""
        self.dist = cl.get("dist")
        self.mode = cl.get("mode", "station")

    def k(self, w: int) -> dict:
        return self.weeks[(w - 1) % 52]

    def g(self, w: int) -> str:
        return self.grades[(w - 1) % 52]


def compute_pair(a: CFacts, b: CFacts, w: int) -> dict:
    ka, kb = a.k(w), b.k(w)
    days_a = [i + 1 for i in range(52) if a.k(i + 1)["rain"] < b.k(i + 1)["rain"] - 1e-9]
    days_b = [i + 1 for i in range(52) if b.k(i + 1)["rain"] < a.k(i + 1)["rain"] - 1e-9]
    ties = [i + 1 for i in range(52) if abs(a.k(i + 1)["rain"] - b.k(i + 1)["rain"]) < 1e-9]
    mm_a = [i + 1 for i in range(52) if a.k(i + 1)["mm"] < b.k(i + 1)["mm"] - 0.05]
    mm_b = [i + 1 for i in range(52) if b.k(i + 1)["mm"] < a.k(i + 1)["mm"] - 0.05]
    mm_ties = [i + 1 for i in range(52) if abs(a.k(i + 1)["mm"] - b.k(i + 1)["mm"]) <= 0.05]
    if ka["rain"] != kb["rain"]:
        win = "a" if ka["rain"] < kb["rain"] else "b"
    elif abs(ka["mm"] - kb["mm"]) > 1e-9:
        win = "a" if ka["mm"] < kb["mm"] else "b"
    else:
        win = "a" if abs(ka["tmax"] - 22) <= abs(kb["tmax"] - 22) else "b"
    lw = "b" if win == "a" else "a"
    shared_ideal = sorted(set(a.ideal_weeks) & set(b.ideal_weeks))
    gaps = [(i + 1, a.k(i + 1)["rain"] - b.k(i + 1)["rain"]) for i in range(52)]
    min_pos = min((abs(g[1]) for g in gaps if abs(g[1]) > 1e-9), default=0.0)
    min_gap_weeks = [g[0] for g in gaps if abs(abs(g[1]) - min_pos) < 1e-9][:2]
    return {
        "ka": ka, "kb": kb, "win": win, "lose": lw,
        "days_a": days_a, "days_b": days_b, "ties": ties,
        "mm_a": mm_a, "mm_b": mm_b, "mm_ties": mm_ties,
        "shared_ideal": shared_ideal,
        "shared_runs": B.cyclic_runs(shared_ideal),
        "ideal_runs_a": B.cyclic_runs(a.ideal_weeks),
        "ideal_runs_b": B.cyclic_runs(b.ideal_weeks),
        "min_pos": min_pos, "min_gap_weeks": min_gap_weeks,
    }


def _compare_gap_weeks(a: CFacts, b: CFacts, weeks: list[int], lang: str) -> str:
    """list weeks as 'Jan W1 and Jan W2 (w1–w2): 3.9 vs 4.0 and 3.7 vs 4.0 rainy days a week'."""
    if not weeks:
        return ""
    parts = []
    for w in weeks[:3]:
        parts.append(f"{B.wlabel(w, lang)}: {B.n1(a.k(w)['rain'])} vs {B.n1(b.k(w)['rain'])} days, {B.n1(a.k(w)['mm'])} vs {B.n1(b.k(w)['mm'])} mm")
    return "; ".join(parts)


def text_en(a: CFacts, b: CFacts, w: int, pf: dict, rng: random.Random) -> dict:
    ka, kb = pf["ka"], pf["kb"]
    win, lose = pf["win"], pf["lose"]
    A, Lo = (a, b) if win == "a" else (b, a)
    kw, kl = (ka, kb) if win == "a" else (kb, ka)
    wl = B.wlabel(w, "en")
    wt = week_title(w, "en")
    wlong = week_long(w, "en")
    gap = kl["rain"] - kw["rain"]
    percent = min(99, round((1 - kw["rain"] / kl["rain"]) * 100)) if kl["rain"] > 0 else 0
    fewer = max(1, round(gap))
    look_flat = kl["rain"] < 1.0
    temp_gap = abs(ka["tmax"] - kb["tmax"])

    # ---------------- verdict
    if gap >= 0.6:
        line = pick(rng, f"{A.en} is the clear winner for {wt}.", f"{A.en} wins {wt} on the weekly numbers.")
        if look_flat:
            evidence = f"Both are dry this week ({A.en} {B.n1(kw['rain'])} · {Lo.en} {B.n1(kl['rain'])} rainy days/wk)."
        else:
            evidence = f"{percent}% less likely to rain than {Lo.en} — {fewer} fewer rainy {'day' if fewer == 1 else 'days'} a week."
    else:
        temp_win = a if abs(ka["tmax"] - 22) <= abs(kb["tmax"] - 22) else b
        A = temp_win
        line = f"{A.en} is the clear winner for {wt}."
        evidence = f"Rain is a wash — the daytime high strongly favours {A.en}."
    wins_all = kw["rain"] < kl["rain"] and kw["mm"] < kl["mm"] and kw["rainProb"] < kl["rainProb"] and kw["score"] >= kl["score"]
    if wins_all:
        detail = pick(
            rng,
            f"{wlong} is the week {A.en} takes on every column, not just the rain count: {B.n1(kw['rain'])} vs {B.n1(kl['rain'])} rainy days a week, {B.n1(kw['mm'])} vs {B.n1(kl['mm'])} mm, a {pct(kw['rainProb'])}% vs {pct(kl['rainProb'])}% daily chance of rain and a {t1(kw['tmax'])}°C vs {t1(kl['tmax'])}°C afternoon, at a trip comfort of {round(kw['score'])} vs {round(kl['score'])}.",
            f"On {wlong} {A.en} leads across the board: {B.n1(kw['rain'])} vs {B.n1(kl['rain'])} rainy days a week, {B.n1(kw['mm'])} vs {B.n1(kl['mm'])} mm, a {pct(kw['rainProb'])}% vs {pct(kl['rainProb'])}% chance of rain, a {t1(kw['tmax'])}°C vs {t1(kl['tmax'])}°C afternoon and comfort {round(kw['score'])} vs {round(kl['score'])}.",
        )
    else:
        detail = pick(
            rng,
            f"{wlong} splits the columns: {A.en} {B.n1(kw['rain'])} vs {B.n1(kl['rain'])} rainy days a week and {B.n1(kw['mm'])} vs {B.n1(kl['mm'])} mm, a {pct(kw['rainProb'])}% vs {pct(kl['rainProb'])}% daily chance of rain, a {t1(kw['tmax'])}°C vs {t1(kl['tmax'])}°C afternoon and a trip comfort of {round(kw['score'])} vs {round(kl['score'])}.",
            f"In {wlong}: rainy days {B.n1(kw['rain'])} vs {B.n1(kl['rain'])}, rainfall {B.n1(kw['mm'])} vs {B.n1(kl['mm'])} mm, daily rain chance {pct(kw['rainProb'])}% vs {pct(kl['rainProb'])}%, daytime high {t1(kw['tmax'])}°C vs {t1(kl['tmax'])}°C and comfort {round(kw['score'])} vs {round(kl['score'])}.",
        )
    verdict = {"title": "The verdict — two lines", "line": line, "evidence": evidence, "detail": detail}

    # ---------------- reversal paragraphs
    nA, nB, nT = len(pf["days_a"]), len(pf["days_b"]), len(pf["ties"])
    mA, mB, mT = len(pf["mm_a"]), len(pf["mm_b"]), len(pf["mm_ties"])
    dom_days = a if nA >= nB else b
    other = b if dom_days is a else a
    flip_weeks = pf["days_b"] if win == "a" else pf["days_a"]  # weeks the chosen-week loser has fewer rainy days
    if nA > nB:
        days_sentence = pick(
            rng,
            f"Across all 52 weeks, {a.en} has fewer rainy days than {b.en} in {nA}, {b.en} has fewer in {nB}, and {nT} {'is an exact tie' if nT == 1 else 'are exact ties'}.",
            f"Over the 52-week year {a.en} edges the rainy-day count in {nA} weeks to {nB}, with {nT} {'tie' if nT == 1 else 'ties'}.",
        )
    elif nB > nA:
        days_sentence = pick(
            rng,
            f"Across all 52 weeks, {b.en} has fewer rainy days than {a.en} in {nB}, {a.en} has fewer in {nA}, and {nT} {'is an exact tie' if nT == 1 else 'are exact ties'}.",
            f"Over the 52-week year {b.en} edges the rainy-day count in {nB} weeks to {nA}, with {nT} {'tie' if nT == 1 else 'ties'}.",
        )
    else:
        days_sentence = f"Across the 52 weeks the rainy-day count is level: each city leads in {nA} weeks, with {nT} ties."
    if mA > mB:
        mm_sentence = f"By rainfall volume the answer is just as one-sided: {a.en}'s weekly total is lower in {mA} of 52 weeks ({b.en} lower in {mB}{', ' + str(mT) + ' tied' if mT else ''})."
    elif mB > mA:
        mm_sentence = f"By rainfall volume the answer is just as one-sided: {b.en}'s weekly total is lower in {mB} of 52 weeks ({a.en} lower in {mA}{', ' + str(mT) + ' tied' if mT else ''})."
    else:
        mm_sentence = f"By rainfall volume the year is level: each has the lower weekly total in {mA} weeks{mT and ', ' + str(mT) + ' tied'}."
    if flip_weeks:
        fw = flip_weeks
        flip_sentence = pick(
            rng,
            f"The only weeks {Lo.en} edges ahead on days are {', '.join(B.wlabel(x, 'en') for x in fw[:3])} (w{fw[0]}{'–w' + str(fw[-1]) if len(fw) > 1 and fw[-1] - fw[0] == len(fw) - 1 else ''}): " + "; ".join(f"{B.n1(Lo.k(x)['rain'])} vs {B.n1(A.k(x)['rain'])}" for x in fw[:3]) + f" rainy days a week — still with {B.n1(Lo.k(fw[0])['mm'])} vs {B.n1(A.k(fw[0])['mm'])} mm and a {t1(Lo.k(fw[0])['tmax'])}°C vs {t1(A.k(fw[0])['tmax'])}°C afternoon.",
            f"{Lo.en} leads on rainy days in only {len(fw)} week{'s' if len(fw) != 1 else ''}: {_compare_gap_weeks(Lo, A, fw, 'en')}. In those weeks the volume still runs the other way, and the gap is not one a trip feels.",
        )
    else:
        flip_sentence = pick(
            rng,
            f"{Lo.en} does not have a single week with fewer rainy days than {A.en} — the day count never flips.",
            f"Not once in the 52 weeks does {Lo.en} come out ahead on rainy days.",
        )
    if pf["ties"]:
        tie_w = pf["ties"]
        tie_sentence = f"{', '.join(B.wlabel(x, 'en') + f' (w{x})' for x in tie_w[:3])} {'is an exact tie' if len(tie_w) == 1 else 'are exact ties'} on days: " + ", ".join(f"{B.n1(a.k(x)['rain'])} each with {B.n1(a.k(x)['mm'])} vs {B.n1(b.k(x)['mm'])} mm" for x in tie_w[:2]) + "."
    else:
        tie_sentence = ""
    p1 = " ".join(x for x in [days_sentence, mm_sentence, flip_sentence, tie_sentence] if x)

    # paragraph 2 — where the gap opens
    shared = pf["shared_ideal"]
    sr = pf["shared_runs"][0] if pf["shared_runs"] else None
    irA = B.cyclic_runs(A.ideal_weeks)
    irL = B.cyclic_runs(Lo.ideal_weeks)
    ia = irA[0] if irA else None
    ib = irL[0] if irL else None
    def _ideal_txt(c, lang):
        ii = (irA[0] if irA else None) if c is A else (irL[0] if irL else None)
        if not ii:
            return ("none — its driest run is " + B.rlabel(c.dry["a"], c.dry["b"], "en")) if lang == "en" else ("없음 — 가장 건조한 구간은 " + B.rlabel(c.dry["a"], c.dry["b"], "ko"))
        return (B.rlabel(ii["a"], ii["b"], "en") + f" ({ii['len']} weeks)") if lang == "en" else (B.rlabel(ii["a"], ii["b"], "ko") + f" ({ii['len']}주)")
    s2 = []
    if shared and sr:
        s2.append(pick(
            rng,
            f"Where the gap opens is the clearest season. Both cities grade ☀️ Ideal for the same {len(shared)} weeks ({B.rlabel(sr['a'], sr['b'], 'en')}, {sr['len']} weeks in one run), but {A.en}'s Ideal run is longer — {B.rlabel(ia['a'], ia['b'], 'en')} ({ia['len']} weeks) against {B.rlabel(ib['a'], ib['b'], 'en')} ({ib['len']} weeks) — and its dry window is {B.rlabel(A.dry['a'], A.dry['b'], 'en')} against {B.rlabel(Lo.dry['a'], Lo.dry['b'], 'en')}." if ia and ib and ia['len'] > ib['len'] else
            f"The ☀️ Ideal weeks overlap for {len(shared)} weeks ({B.rlabel(sr['a'], sr['b'], 'en')}). {A.en}'s best Ideal run is {_ideal_txt(A, 'en')}, {Lo.en}'s is {_ideal_txt(Lo, 'en')}; their clearest stretches are {B.rlabel(A.dry['a'], A.dry['b'], 'en')} and {B.rlabel(Lo.dry['a'], Lo.dry['b'], 'en')}.",
            f"The ☀️ Ideal weeks overlap for {len(shared)} weeks ({B.rlabel(sr['a'], sr['b'], 'en')}). {A.en}'s Ideal run reaches {ia['len']} weeks ({B.rlabel(ia['a'], ia['b'], 'en')}) against {Lo.en}'s {ib['len']} ({B.rlabel(ib['a'], ib['b'], 'en')}); their clearest stretches are {B.rlabel(A.dry['a'], A.dry['b'], 'en')} and {B.rlabel(Lo.dry['a'], Lo.dry['b'], 'en')}." if ia and ib else
            f"The ☀️ Ideal weeks overlap for {len(shared)} weeks ({B.rlabel(sr['a'], sr['b'], 'en')}); {A.en}'s clearest stretch is {B.rlabel(A.dry['a'], A.dry['b'], 'en')} and {Lo.en}'s {B.rlabel(Lo.dry['a'], Lo.dry['b'], 'en')}.",
        ))
    elif shared:
        s2.append(f"The two cities share {len(shared)} ☀️ Ideal weeks ({', '.join(B.wlabel(x, 'en') for x in shared[:3])}), but no single run long enough to call a season.")
    else:
        s2.append(f"There is not a single week both cities grade ☀️ Ideal: {A.en}'s best run is {_ideal_txt(A, 'en')} and {Lo.en}'s is {_ideal_txt(Lo, 'en')}.")
    wm, wp = (w - 2) % 52 + 1, w % 52 + 1
    s2.append(pick(
        rng,
        f"Shift one week either way and the same-week winner does not change: at w{wm} {a.en} averages {B.n1(a.k(wm)['rain'])} days and {B.n1(a.k(wm)['mm'])} mm against {b.en}'s {B.n1(b.k(wm)['rain'])} and {B.n1(b.k(wm)['mm'])}; at w{wp}, {B.n1(a.k(wp)['rain'])} and {B.n1(a.k(wp)['mm'])} against {B.n1(b.k(wp)['rain'])} and {B.n1(b.k(wp)['mm'])}.",
        f"One week before (w{wm}) the figures are {a.en} {B.n1(a.k(wm)['rain'])} days · {B.n1(a.k(wm)['mm'])} mm vs {b.en} {B.n1(b.k(wm)['rain'])} · {B.n1(b.k(wm)['mm'])}; one week after (w{wp}), {B.n1(a.k(wp)['rain'])} · {B.n1(a.k(wp)['mm'])} vs {B.n1(b.k(wp)['rain'])} · {B.n1(b.k(wp)['mm'])}.",
    ))
    s2.append(pick(
        rng,
        f"In the chosen week the gap is {B.n1(abs(gap))} of a day at {B.n1(kl['rain'])} vs {B.n1(kw['rain'])}" + (" — the smallest margin this page treats as a clear rain win." if 0.55 <= gap < 1.2 else "."),
        f"The chosen week separates them by {B.n1(abs(gap))} of a rainy day ({B.n1(kw['rain'])} vs {B.n1(kl['rain'])}), with {B.n1(kw['mm'])} vs {B.n1(kl['mm'])} mm.",
    ))
    if pf["min_gap_weeks"]:
        ws = pf["min_gap_weeks"]
        wlabs = ", ".join(f"{B.wlabel(x, 'en')} (w{x})" for x in ws)
        wvals = ", ".join(f"{B.n1(a.k(x)['rain'])} vs {B.n1(b.k(x)['rain'])}" for x in ws)
        near_level = pf["min_pos"] < 0.35
        s2.append(pick(
            rng,
            f"The narrowest gap of the year is {B.n1(pf['min_pos'])} of a day at {wlabs} — {wvals} — " + ("a difference no trip can feel." if near_level else "the closest the two get."),
            f"At its narrowest, the gap is {B.n1(pf['min_pos'])} of a day ({wlabs}: {wvals})" + (" where the two cities are effectively level." if near_level else "."),
        ))
    p2 = " ".join(s2)

    # paragraph 3 — wet half / mirror
    s3 = []
    s3.append(pick(
        rng,
        f"The wet side of the year mirrors this. {A.en}'s wet season is {B.rlabel(A.wet['a'], A.wet['b'], 'en')} ({B.n1(A.wet['rain'])} rainy days, {B.n1(A.wet['mm'])} mm a week) against {Lo.en}'s {B.rlabel(Lo.wet['a'], Lo.wet['b'], 'en')} ({B.n1(Lo.wet['rain'])} days, {B.n1(Lo.wet['mm'])} mm).",
        f"In the wet half, {A.en} peaks at {B.rlabel(A.wet['a'], A.wet['b'], 'en')} ({B.n1(A.wet['rain'])} days, {B.n1(A.wet['mm'])} mm a week) and {Lo.en} at {B.rlabel(Lo.wet['a'], Lo.wet['b'], 'en')} ({B.n1(Lo.wet['rain'])} days, {B.n1(Lo.wet['mm'])} mm).",
    ))
    same_peak = a.mm_max["w"] == b.mm_max["w"]
    s3.append(pick(
        rng,
        f"The wettest single week is {'the same one for both: ' if same_peak else 'different: '}{B.wlabel(a.mm_max['w'], 'en')} (w{a.mm_max['w']}) for {a.en} ({B.n1(a.mm_max['rain'])} days, {B.n1(a.mm_max['mm'])} mm)" + (f" and {B.wlabel(b.mm_max['w'], 'en')} (w{b.mm_max['w']}) for {b.en} ({B.n1(b.mm_max['rain'])} days, {B.n1(b.mm_max['mm'])} mm)." if not same_peak else f", and the same for {b.en} ({B.n1(b.mm_max['rain'])} days, {B.n1(b.mm_max['mm'])} mm)."),
        f"Heaviest week: {a.en} {B.wlabel(a.mm_max['w'], 'en')} (w{a.mm_max['w']}, {B.n1(a.mm_max['mm'])} mm) and {b.en} {B.wlabel(b.mm_max['w'], 'en')} (w{b.mm_max['w']}, {B.n1(b.mm_max['mm'])} mm)" + (" — the same week." if same_peak else "."),
    ))
    s3.append(f"Over the year {a.en} collects {B.n1(a.annual_rain)} rainy days and {int(round(a.annual_mm)):,} mm, {b.en} {B.n1(b.annual_rain)} days and {int(round(b.annual_mm)):,} mm; {a.en} has {a.wet_count} of 52 weeks graded 🌧️ Rainy, {b.en} {b.wet_count}.")
    p3 = " ".join(s3)

    # ---------------- who should pick which
    who = []
    who.append(f"**Fixed {wt} dates (w{w}): pick {A.en}.** It wins the week on the headline numbers — {B.n1(kw['rain'])} vs {B.n1(kl['rain'])} rainy days, {B.n1(kw['mm'])} vs {B.n1(kl['mm'])} mm, {pct(kw['rainProb'])}% vs {pct(kl['rainProb'])}% daily rain chance, {round(kw['score'])} vs {round(kl['score'])} comfort.")
    if shared and sr:
        # wettest shared week for A vs driest for Lo in shared weeks
        a_in = max(shared, key=lambda x: (a.k(x)["rain"], a.k(x)["mm"]))
        b_in = min(shared, key=lambda x: (b.k(x)["rain"], b.k(x)["mm"]))
        who.append(f"**Flexible dates: both are ☀️ Ideal from {B.rlabel(sr['a'], sr['b'], 'en')} ({sr['len']} weeks), so the window matters more than the city.** Inside that run {A.en}'s wettest week is {B.wlabel(a_in, 'en')} ({B.n1(a.k(a_in)['rain'])} days, {B.n1(a.k(a_in)['mm'])} mm) and {Lo.en}'s driest is {B.wlabel(b_in, 'en')} ({B.n1(b.k(b_in)['rain'])} days, {B.n1(b.k(b_in)['mm'])} mm).")
    else:
        who.append(f"**Flexible dates: {A.en} is the safer pick whenever the year has no shared Ideal stretch.** Its clearest run is {B.rlabel(A.dry['a'], A.dry['b'], 'en')} against {B.rlabel(Lo.dry['a'], Lo.dry['b'], 'en')}.")
    cooler = a if a.tmax_mean < b.tmax_mean else b
    warmer = b if cooler is a else a
    who.append(f"**You want the {'cooler' if cooler is a else 'milder'} afternoon: {cooler.en}.** In the chosen week the afternoon is {t1(ka['tmax'])}°C in {a.en} vs {t1(kb['tmax'])}°C in {b.en}; over the year the average daytime high is {t1(cooler.tmax_mean)}°C in {cooler.en} against {t1(warmer.tmax_mean)}°C in {warmer.en}.")
    who.append(f"**Your dates land in the wet half ({B.wlabel(a.mm_max['w'], 'en')} for {a.en}, {B.wlabel(b.mm_max['w'], 'en')} for {b.en}): expect rain whichever you choose.** {a.en} {B.n1(a.mm_max['rain'])} days · {B.n1(a.mm_max['mm'])} mm, {b.en} {B.n1(b.mm_max['rain'])} days · {B.n1(b.mm_max['mm'])} mm.")

    # ---------------- data & dates
    def st(c: CFacts) -> str:
        if c.mode == "station":
            return f"{c.en}: {B.station_display(c.station)}, {c.dist} km"
        return f"{c.en}: regional normals, {B.station_display(c.station)}, {c.dist} km"

    dates = {
        "title": "Data and dates",
        "lines": [
            f"Data aggregated: 2026-01 · NASA POWER daily data 2016–2025 (10-year weekly normals) · WMO Climatological Standard Normals 1991–2020 ({st(a)}; {st(b)}).",
            f"A rainy day is 1 mm or more; weeks run from 1 January (w{w} = {week_dates(w, 'en')}). Full method: /data.",
            "Page reviewed and updated: 2026-12 · The data is rebuilt once a year; the next rebuild is 2027-01.",
        ],
    }

    # ---------------- FAQ (2)
    more = a if a.annual_mm >= b.annual_mm else b
    less = b if more is a else a
    faq = []
    faq.append({
        "q": f"Why does {more.en} get more rain than {less.en} in the same week?",
        "a": f"This page reports the 10-year weekly normals, not causes. What the numbers show is a consistent gap: in {wl} (w{w}) {more.en} averages {B.n1(more.k(w)['rain'])} rainy days and {B.n1(more.k(w)['mm'])} mm against {less.en}'s {B.n1(less.k(w)['rain'])} and {B.n1(less.k(w)['mm'])}; its wettest week is {B.wlabel(more.mm_max['w'], 'en')} at {B.n1(more.mm_max['mm'])} mm and over the year it logs {B.n1(more.annual_rain)} rainy days and {int(round(more.annual_mm)):,} mm against {int(round(less.annual_mm)):,} mm.",
    })
    if flip_weeks:
        fq = f"Is there any week when {Lo.en} is the drier city?"
        fw_txt = "; ".join(f"{B.wlabel(x, 'en')} (w{x}): {B.n1(Lo.k(x)['rain'])} vs {B.n1(A.k(x)['rain'])} days, {B.n1(Lo.k(x)['mm'])} vs {B.n1(A.k(x)['mm'])} mm" for x in flip_weeks[:3])
        fa = f"Only on rainy-day count, and only in {len(flip_weeks)} week{'s' if len(flip_weeks) != 1 else ''}: {fw_txt}. On rainfall volume the year is {'level' if mA == mB else 'still ' + (a.en if mA > mB else b.en) + '-favoured'}, and the chosen week is not close."
    else:
        fq = f"Is there any week when {Lo.en} is the drier city?"
        fa = f"No — {Lo.en} does not come out ahead on rainy days in any of the 52 weeks. Across the year {a.en} has fewer rainy days in {len(pf['days_a'])} weeks, {b.en} in {len(pf['days_b'])}, with {len(pf['ties'])} ties; on volume, {a.en} is lower in {len(pf['mm_a'])} weeks and {b.en} in {len(pf['mm_b'])}."
    faq.append({"q": fq, "a": fa})

    return {
        "verdict": verdict,
        "table": table_block(a, b, w, pf, "en"),
        "reversalTitle": "Where the winner flips — and where it does not",
        "reversal": [p1, p2, p3],
        "whoTitle": "Who should pick which",
        "who": who,
        "dates": dates,
        "faq": {"title": f"{a.en} vs {b.en} questions", "faq": faq},
    }


def table_block(a: CFacts, b: CFacts, w: int, pf: dict, lang: str) -> dict:
    en = lang == "en"
    ka, kb = pf["ka"], pf["kb"]
    wl = B.wlabel(w, lang)
    v = B.n1
    if en:
        title = f"Key numbers — {a.en} vs {b.en} at {wl}"
        cap = f"{a.en} vs {b.en} — 10-year weekly normals, week {w} ({wl}, {week_dates(w, 'en')}). A rainy day is 1 mm or more."
        head = ["Measure", a.en, b.en]
        rows = [
            [f"{wl} rainy days/wk", v(ka["rain"]), v(kb["rain"])],
            [f"{wl} rain", f"{v(ka['mm'])} mm", f"{v(kb['mm'])} mm"],
            [f"{wl} daily chance of rain", f"{pct(ka['rainProb'])}%", f"{pct(kb['rainProb'])}%"],
            [f"{wl} day high / night low", f"{t1(ka['tmax'])}°C / {t1(ka['tmin'])}°C", f"{t1(kb['tmax'])}°C / {t1(kb['tmin'])}°C"],
            [f"{wl} trip comfort", f"{round(ka['score'])} / 100", f"{round(kb['score'])} / 100"],
            ["Clearest stretch of the year", f"{B.rlabel(a.dry['a'], a.dry['b'], 'en')} · {v(a.dry['rain'])} days/wk · {v(a.dry['mm'])} mm", f"{B.rlabel(b.dry['a'], b.dry['b'], 'en')} · {v(b.dry['rain'])} days/wk · {v(b.dry['mm'])} mm"],
            ["Wet season", f"{B.rlabel(a.wet['a'], a.wet['b'], 'en')} · {v(a.wet['rain'])} days/wk · {v(a.wet['mm'])} mm", f"{B.rlabel(b.wet['a'], b.wet['b'], 'en')} · {v(b.wet['rain'])} days/wk · {v(b.wet['mm'])} mm"],
            ["Wettest single week", f"{B.wlabel(a.mm_max['w'], 'en')} (w{a.mm_max['w']}) · {v(a.mm_max['rain'])} days · {v(a.mm_max['mm'])} mm", f"{B.wlabel(b.mm_max['w'], 'en')} (w{b.mm_max['w']}) · {v(b.mm_max['rain'])} days · {v(b.mm_max['mm'])} mm"],
            ["Weeks graded 🌧️ Rainy", f"{a.wet_count} of 52", f"{b.wet_count} of 52"],
            ["Year: rainy days / rain", f"{v(a.annual_rain)} days · {int(round(a.annual_mm)):,} mm", f"{v(b.annual_rain)} days · {int(round(b.annual_mm)):,} mm"],
        ]
        note = "\"Clearest stretch\" and \"wet season\" are the longest runs of 4–14 consecutive weeks with the lowest and highest mean rainy days; the other rows are the selected week itself or the full 52-week sum."
    else:
        title = f"핵심 지표 비교 — {a.ko} vs {b.ko} {wl}"
        cap = f"{a.ko} vs {b.ko} — 10년 주간 평균, {w}주차({wl}, {week_dates(w, 'ko')}). 비 오는 날은 하루 1mm 이상 온 날이에요."
        head = ["지표", a.ko, b.ko]
        rows = [
            [f"{wl} 주당 비일수", f"{v(ka['rain'])}일", f"{v(kb['rain'])}일"],
            [f"{wl} 주당 강수량", f"{v(ka['mm'])}mm", f"{v(kb['mm'])}mm"],
            [f"{wl} 일일 강수확률", f"{pct(ka['rainProb'])}%", f"{pct(kb['rainProb'])}%"],
            [f"{wl} 낮 최고 / 밤 최저", f"{t1(ka['tmax'])}°C / {t1(ka['tmin'])}°C", f"{t1(kb['tmax'])}°C / {t1(kb['tmin'])}°C"],
            [f"{wl} 여행 쾌적도", f"{round(ka['score'])}점 / 100점", f"{round(kb['score'])}점 / 100점"],
            ["1년 중 가장 맑은 주간", f"{B.rlabel(a.dry['a'], a.dry['b'], 'ko')} · 주당 {v(a.dry['rain'])}일 · {v(a.dry['mm'])}mm", f"{B.rlabel(b.dry['a'], b.dry['b'], 'ko')} · 주당 {v(b.dry['rain'])}일 · {v(b.dry['mm'])}mm"],
            ["비 잦은 우기", f"{B.rlabel(a.wet['a'], a.wet['b'], 'ko')} · 주당 {v(a.wet['rain'])}일 · {v(a.wet['mm'])}mm", f"{B.rlabel(b.wet['a'], b.wet['b'], 'ko')} · 주당 {v(b.wet['rain'])}일 · {v(b.wet['mm'])}mm"],
            ["가장 비 많은 한 주", f"{B.wlabel(a.mm_max['w'], 'ko')}({a.mm_max['w']}주차) · {v(a.mm_max['rain'])}일 · {v(a.mm_max['mm'])}mm", f"{B.wlabel(b.mm_max['w'], 'ko')}({b.mm_max['w']}주차) · {v(b.mm_max['rain'])}일 · {v(b.mm_max['mm'])}mm"],
            ["🌧️ 비 잦음 등급 주 수", f"52주 중 {a.wet_count}주", f"52주 중 {b.wet_count}주"],
            ["연간 비일수 / 강수량", f"{v(a.annual_rain)}일 · {int(round(a.annual_mm)):,}mm", f"{v(b.annual_rain)}일 · {int(round(b.annual_mm)):,}mm"],
        ]
        note = "'가장 맑은 주간'과 '비 잦은 우기'는 4~14주 연속 구간 가운데 평균 비일수가 가장 적고 많은 구간이고, 나머지 줄은 선택한 주간 자체나 52주 합계예요."
    return {"title": title, "caption": cap, "head": head, "rows": rows, "note": note}


def text_ko(a: CFacts, b: CFacts, w: int, pf: dict, rng: random.Random) -> dict:
    ka, kb = pf["ka"], pf["kb"]
    win, lose = pf["win"], pf["lose"]
    A, Lo = (a, b) if win == "a" else (b, a)
    kw, kl = (ka, kb) if win == "a" else (kb, ka)
    wl = B.wlabel(w, "ko")
    wt = week_title(w, "ko")
    wlong = week_long(w, "ko")
    gap = kl["rain"] - kw["rain"]
    percent = min(99, round((1 - kw["rain"] / kl["rain"]) * 100)) if kl["rain"] > 0 else 0
    fewer = max(1, round(gap))
    look_flat = kl["rain"] < 1.0
    wins_all = kw["rain"] < kl["rain"] and kw["mm"] < kl["mm"] and kw["rainProb"] < kl["rainProb"] and kw["score"] >= kl["score"]

    if gap >= 0.6:
        line = pick(rng,
                    f"{wt}엔 {josa(A.ko, '이가')} 훨씬 쾌적해요",
                    f"{wt}는 {josa(A.ko, '이가')} 앞서요",
                    f"{wt}엔 {josa(A.ko, '을를')} 고르세요")
        if look_flat:
            evidence = f"두 곳 다 비 걱정이 적은 시기예요 ({A.ko} 주 {B.n1(kw['rain'])}일 · {Lo.ko} 주 {B.n1(kl['rain'])}일)"
        else:
            evidence = f"{Lo.ko}보다 비 올 확률이 {percent}% 낮고, 비 오는 날도 주 {fewer}일 적어요"
    else:
        temp_win = a if abs(ka["tmax"] - 22) <= abs(kb["tmax"] - 22) else b
        A = temp_win
        line = f"{wt}엔 {josa(A.ko, '이가')} 훨씬 쾌적해요"
        evidence = f"비는 비슷해도 낮 기온이 {A.ko} 쪽이 여행하기 좋아요"
    if wins_all:
        detail = pick(rng,
                      f"{wlong}는 비일수만이 아니라 모든 지표에서 {josa(A.ko, '이가')} 앞서요. 주당 비 {B.n1(kw['rain'])}일 vs {B.n1(kl['rain'])}일, {B.n1(kw['mm'])}mm vs {B.n1(kl['mm'])}mm, 일일 강수확률 {pct(kw['rainProb'])}% vs {pct(kl['rainProb'])}%, 낮 {t1(kw['tmax'])}°C vs {t1(kl['tmax'])}°C에 여행 쾌적도 {round(kw['score'])}점 vs {round(kl['score'])}점이에요.",
                      f"{wlong}의 지표를 나란히 보면 {A.ko} 주당 비 {B.n1(kw['rain'])}일 vs {B.n1(kl['rain'])}일, {B.n1(kw['mm'])}mm vs {B.n1(kl['mm'])}mm, 일일 강수확률 {pct(kw['rainProb'])}% vs {pct(kl['rainProb'])}%, 낮 {t1(kw['tmax'])}°C vs {t1(kl['tmax'])}°C, 여행 쾌적도 {round(kw['score'])}점 vs {round(kl['score'])}점이에요.")
    else:
        detail = pick(rng,
                      f"{wlong}의 지표를 나란히 보면 {A.ko} 주당 비 {B.n1(kw['rain'])}일 vs {B.n1(kl['rain'])}일, {B.n1(kw['mm'])}mm vs {B.n1(kl['mm'])}mm, 일일 강수확률 {pct(kw['rainProb'])}% vs {pct(kl['rainProb'])}%, 낮 {t1(kw['tmax'])}°C vs {t1(kl['tmax'])}°C에 여행 쾌적도 {round(kw['score'])}점 vs {round(kl['score'])}점이에요.",
                      f"{wlong} 기준으로 주당 비는 {B.n1(kw['rain'])}일 vs {B.n1(kl['rain'])}일, 강수량은 {B.n1(kw['mm'])}mm vs {B.n1(kl['mm'])}mm예요. 일일 강수확률은 {pct(kw['rainProb'])}% vs {pct(kl['rainProb'])}%, 낮 최고는 {t1(kw['tmax'])}°C vs {t1(kl['tmax'])}°C, 쾌적도는 {round(kw['score'])}점 vs {round(kl['score'])}점이에요.")
    verdict = {"title": "결론 — 두 줄", "line": line, "evidence": evidence, "detail": detail}

    nA, nB, nT = len(pf["days_a"]), len(pf["days_b"]), len(pf["ties"])
    mA, mB, mT = len(pf["mm_a"]), len(pf["mm_b"]), len(pf["mm_ties"])
    if nA >= nB:
        days_sentence = pick(rng,
                             f"52주 전체를 놓고 보면 {josa(a.ko, '이가')} {b.ko}보다 주당 비일수가 적은 주가 {nA}주, {josa(b.ko, '이가')} 적은 주가 {nB}주, 정확히 같은 주가 {nT}주예요.",
                             f"한 해 52주 중 주당 비일수는 {a.ko} 쪽이 적은 주가 {nA}주, {b.ko} 쪽이 적은 주가 {nB}주이고 {nT}주는 같아요.")
    else:
        days_sentence = pick(rng,
                             f"52주 전체를 놓고 보면 {b.ko} 쪽이 주당 비일수가 적은 주가 {nB}주, {a.ko} 쪽이 적은 주가 {nA}주, 정확히 같은 주가 {nT}주예요.",
                             f"한 해 52주 중 주당 비일수는 {b.ko} 쪽이 적은 주가 {nB}주, {a.ko} 쪽이 적은 주가 {nA}주이고 {nT}주는 같아요.")
    if mA > mB:
        mm_sentence = f"주당 강수량 기준으로는 {a.ko} 쪽이 적은 주가 52주 중 {mA}주({b.ko} {mB}주" + (f", {mT}주는 같음" if mT else "") + ")예요."
    elif mB > mA:
        mm_sentence = f"주당 강수량 기준으로는 {b.ko} 쪽이 적은 주가 52주 중 {mB}주({a.ko} {mA}주" + (f", {mT}주는 같음" if mT else "") + ")예요."
    else:
        mm_sentence = f"주당 강수량은 52주 중 {mA}주씩 엎치락뒤치락해요" + (f"(같은 주 {mT}주)." if mT else ".")
    flip_weeks = pf["days_b"] if win == "a" else pf["days_a"]
    if flip_weeks:
        fw = flip_weeks
        flip_sentence = pick(rng,
                             f"{Lo.ko} 쪽이 비일수에서 앞서는 주는 {len(fw)}주뿐이에요. " + "; ".join(f"{B.wlabel(x, 'ko')}({x}주차) {B.n1(Lo.k(x)['rain'])}일 vs {B.n1(A.k(x)['rain'])}일" for x in fw[:3]) + f"이고, 그 주에도 강수량은 {B.n1(Lo.k(fw[0])['mm'])}mm vs {B.n1(A.k(fw[0])['mm'])}mm, 낮 최고는 {t1(Lo.k(fw[0])['tmax'])}°C vs {t1(A.k(fw[0])['tmax'])}°C예요.",
                             f"{josa(Lo.ko, '이가')} 비일수에서 이기는 주는 {len(fw)}주로, " + ", ".join(f"{B.wlabel(x, 'ko')} {B.n1(Lo.k(x)['rain'])}일 vs {B.n1(A.k(x)['rain'])}일" for x in fw[:3]) + "예요. 그 주에도 강수량은 반대 방향이고 차이는 여행에서 느낄 정도가 아니에요.")
    else:
        flip_sentence = pick(rng, f"{Lo.ko} 쪽이 주당 비일수에서 앞서는 주는 52주 중 한 주도 없어요.", f"52주 어느 주에도 비일수 기준으로 {josa(Lo.ko, '이가')} {josa(A.ko, '을를')} 앞서지 못해요.")
    if pf["ties"]:
        tie_sentence = (f"{', '.join(B.wlabel(x, 'ko') + f'({x}주차)' for x in pf['ties'][:3])}는 비일수 동률" + ("이에요" if len(pf["ties"]) == 1 else "이에요") + " — " + ", ".join(f"둘 다 {B.n1(a.k(x)['rain'])}일, {B.n1(a.k(x)['mm'])}mm vs {B.n1(b.k(x)['mm'])}mm" for x in pf["ties"][:2]) + ".")
    else:
        tie_sentence = ""
    p1 = " ".join(x for x in [days_sentence, mm_sentence, flip_sentence, tie_sentence] if x)

    shared = pf["shared_ideal"]
    sr = pf["shared_runs"][0] if pf["shared_runs"] else None
    irA2 = B.cyclic_runs(A.ideal_weeks)
    irL2 = B.cyclic_runs(Lo.ideal_weeks)
    ia = irA2[0] if irA2 else None
    ib = irL2[0] if irL2 else None
    def _ideal_ko(c):
        ii = (irA2[0] if irA2 else None) if c is A else (irL2[0] if irL2 else None)
        if not ii:
            return "없음 — 가장 건조한 구간은 " + B.rlabel(c.dry["a"], c.dry["b"], "ko")
        return B.rlabel(ii["a"], ii["b"], "ko") + f" ({ii['len']}주)"
    s2 = []
    if shared and sr and ia and ib and ia["len"] > ib["len"]:
        s2.append(f"격차가 벌어지는 곳은 가장 맑은 시기예요. 두 도시 모두 {B.rlabel(sr['a'], sr['b'], 'ko')}({sr['len']}주) {len(shared)}주 동안 ☀️ 아주 맑음 등급이지만, {josa(A.ko, '은는')} {B.rlabel(ia['a'], ia['b'], 'ko')} {ia['len']}주로 더 길고, {josa(Lo.ko, '은는')} {B.rlabel(ib['a'], ib['b'], 'ko')} {ib['len']}주예요. 가장 맑은 구간도 {B.rlabel(A.dry['a'], A.dry['b'], 'ko')} vs {B.rlabel(Lo.dry['a'], Lo.dry['b'], 'ko')}로 갈려요.")
    elif shared and sr:
        s2.append(f"☀️ 아주 맑음 주는 {B.rlabel(sr['a'], sr['b'], 'ko')}에 {len(shared)}주 겹쳐요. {A.ko}의 맑은 구간은 {_ideal_ko(A)}, {Lo.ko}의 맑은 구간은 {_ideal_ko(Lo)}이고, 가장 건조한 구간은 각각 {B.rlabel(A.dry['a'], A.dry['b'], 'ko')}와 {B.rlabel(Lo.dry['a'], Lo.dry['b'], 'ko')}예요.")
    elif shared:
        s2.append(f"두 도시가 함께 ☀️ 아주 맑음인 주는 {len(shared)}주({', '.join(B.wlabel(x, 'ko') for x in shared[:3])})지만, 계절이라 부를 만큼 길지 않아요.")
    else:
        s2.append(f"두 도시가 함께 ☀️ 아주 맑음인 주는 한 주도 없어요. {A.ko}의 가장 좋은 구간은 {_ideal_ko(A)}, {Lo.ko}의 가장 좋은 구간은 {_ideal_ko(Lo)}예요.")
    wm, wp = (w - 2) % 52 + 1, w % 52 + 1
    s2.append(pick(rng,
                   f"앞뒤 한 주를 봐도 같은 주 기준 결과는 그대로예요. {wm}주차엔 {a.ko} {B.n1(a.k(wm)['rain'])}일·{B.n1(a.k(wm)['mm'])}mm vs {b.ko} {B.n1(b.k(wm)['rain'])}일·{B.n1(b.k(wm)['mm'])}mm, {wp}주차엔 {B.n1(a.k(wp)['rain'])}일·{B.n1(a.k(wp)['mm'])}mm vs {B.n1(b.k(wp)['rain'])}일·{B.n1(b.k(wp)['mm'])}mm예요.",
                   f"한 주 앞({wm}주차)에는 {a.ko} {B.n1(a.k(wm)['rain'])}일·{B.n1(a.k(wm)['mm'])}mm, {b.ko} {B.n1(b.k(wm)['rain'])}일·{B.n1(b.k(wm)['mm'])}mm이고, 한 주 뒤({wp}주차)에는 {B.n1(a.k(wp)['rain'])}일·{B.n1(a.k(wp)['mm'])}mm vs {B.n1(b.k(wp)['rain'])}일·{B.n1(b.k(wp)['mm'])}mm예요."))
    s2.append(pick(rng,
                   f"선택한 {wl}는 비일수 격차가 {B.n1(abs(gap))}일({B.n1(kl['rain'])}일 vs {B.n1(kw['rain'])}일)이에요" + (" — 이 페이지가 '분명한 승'으로 부르는 최소 폭이에요." if 0.55 <= gap < 1.2 else "."),
                   f"선택한 주의 차이는 주당 {B.n1(abs(gap))}일({B.n1(kw['rain'])}일 vs {B.n1(kl['rain'])}일), 강수량으로는 {B.n1(kw['mm'])}mm vs {B.n1(kl['mm'])}mm예요."))
    if pf["min_gap_weeks"]:
        ws = pf["min_gap_weeks"]
        near_level = pf["min_pos"] < 0.35
        s2.append(pick(rng,
                       f"1년 중 가장 좁은 격차는 {B.n1(pf['min_pos'])}일로 " + ", ".join(f"{B.wlabel(x, 'ko')}({x}주차) {B.n1(a.k(x)['rain'])}일 vs {B.n1(b.k(x)['rain'])}일" for x in ws) + ("예요. 여행에서 느낄 차이는 아니에요." if near_level else "예요."),
                       f"가장 좁을 때는 차이가 {B.n1(pf['min_pos'])}일에 불과해요(" + ", ".join(f"{B.wlabel(x, 'ko')} {B.n1(a.k(x)['rain'])}일 vs {B.n1(b.k(x)['rain'])}일" for x in ws) + ")." + (" 두 도시가 사실상 같은 상태예요." if near_level else "")))
    p2 = " ".join(s2)

    s3 = []
    s3.append(pick(rng,
                   f"비가 많은 쪽은 반대 그림이에요. {A.ko}의 비 잦은 우기는 {B.rlabel(A.wet['a'], A.wet['b'], 'ko')}(주당 {B.n1(A.wet['rain'])}일·{B.n1(A.wet['mm'])}mm)이고, {josa(Lo.ko, '은는')} {B.rlabel(Lo.wet['a'], Lo.wet['b'], 'ko')}(주당 {B.n1(Lo.wet['rain'])}일·{B.n1(Lo.wet['mm'])}mm)예요.",
                   f"우기 쪽에서는 {A.ko}의 절정이 {B.rlabel(A.wet['a'], A.wet['b'], 'ko')}(주당 {B.n1(A.wet['rain'])}일·{B.n1(A.wet['mm'])}mm), {Lo.ko}의 절정이 {B.rlabel(Lo.wet['a'], Lo.wet['b'], 'ko')}(주당 {B.n1(Lo.wet['rain'])}일·{B.n1(Lo.wet['mm'])}mm)예요."))
    same_peak = a.mm_max["w"] == b.mm_max["w"]
    s3.append(pick(rng,
                   f"가장 비 많은 한 주는 " + (f"두 도시 모두 {B.wlabel(a.mm_max['w'], 'ko')}({a.mm_max['w']}주차)로 같아요 — {a.ko} {B.n1(a.mm_max['rain'])}일·{B.n1(a.mm_max['mm'])}mm, {b.ko} {B.n1(b.mm_max['rain'])}일·{B.n1(b.mm_max['mm'])}mm." if same_peak else f"{a.ko} {B.wlabel(a.mm_max['w'], 'ko')}({a.mm_max['w']}주차) {B.n1(a.mm_max['mm'])}mm와 {b.ko} {B.wlabel(b.mm_max['w'], 'ko')}({b.mm_max['w']}주차) {B.n1(b.mm_max['mm'])}mm로 달라요."),
                   f"최다 강수 주는 " + (f"같은 {B.wlabel(a.mm_max['w'], 'ko')} — {a.ko} {B.n1(a.mm_max['mm'])}mm, {b.ko} {B.n1(b.mm_max['mm'])}mm예요." if same_peak else f"{a.ko} {B.wlabel(a.mm_max['w'], 'ko')} {B.n1(a.mm_max['mm'])}mm, {b.ko} {B.wlabel(b.mm_max['w'], 'ko')} {B.n1(b.mm_max['mm'])}mm예요.")))
    s3.append(f"1년 합계로는 {josa(a.ko, '이가')} 비일수 {B.n1(a.annual_rain)}일·{int(round(a.annual_mm)):,}mm, {josa(b.ko, '이가')} {B.n1(b.annual_rain)}일·{int(round(b.annual_mm)):,}mm이고, 🌧️ 비 잦음 등급 주는 {a.ko} {a.wet_count}주, {b.ko} {b.wet_count}주예요.")
    p3 = " ".join(s3)

    who = []
    who.append(f"**{wt}({w}주차) 날짜가 고정이라면 {A.ko}.** 비일수 {B.n1(kw['rain'])}일 vs {B.n1(kl['rain'])}일, 강수량 {B.n1(kw['mm'])}mm vs {B.n1(kl['mm'])}mm, 일일 강수확률 {pct(kw['rainProb'])}% vs {pct(kl['rainProb'])}%, 쾌적도 {round(kw['score'])}점 vs {round(kl['score'])}점으로 앞서요.")
    if shared and sr:
        a_in = max(shared, key=lambda x: (a.k(x)["rain"], a.k(x)["mm"]))
        b_in = min(shared, key=lambda x: (b.k(x)["rain"], b.k(x)["mm"]))
        who.append(f"**날짜가 유동적이라면 도시보다 주간을 먼저 보세요.** 두 도시 모두 {B.rlabel(sr['a'], sr['b'], 'ko')}({sr['len']}주) ☀️ 아주 맑음이에요. 그 구간에서 {A.ko}의 가장 비 잦은 주는 {B.wlabel(a_in, 'ko')}({B.n1(a.k(a_in)['rain'])}일·{B.n1(a.k(a_in)['mm'])}mm), {Lo.ko}의 가장 건조한 주는 {B.wlabel(b_in, 'ko')}({B.n1(b.k(b_in)['rain'])}일·{B.n1(b.k(b_in)['mm'])}mm)예요.")
    else:
        who.append(f"**날짜가 유동적이라면 {josa(A.ko, '이가')} 안전해요.** 함께 맑은 구간이 없는 해라, 맑은 구간은 {B.rlabel(A.dry['a'], A.dry['b'], 'ko')} vs {B.rlabel(Lo.dry['a'], Lo.dry['b'], 'ko')}예요.")
    cooler = a if a.tmax_mean < b.tmax_mean else b
    warmer = b if cooler is a else a
    who.append(f"**낮이 {'선선한' if cooler is a else '온화한'} 쪽을 원한다면 {cooler.ko}.** 선택한 주의 낮 최고는 {a.ko} {t1(ka['tmax'])}°C, {b.ko} {t1(kb['tmax'])}°C이고, 연평균 낮 최고는 {cooler.ko} {t1(cooler.tmax_mean)}°C vs {warmer.ko} {t1(warmer.tmax_mean)}°C예요.")
    who.append(f"**날짜가 우기에 걸렸다면({a.ko} {B.wlabel(a.mm_max['w'], 'ko')}, {b.ko} {B.wlabel(b.mm_max['w'], 'ko')}) 어느 쪽도 건조하지 않아요.** {a.ko} {B.n1(a.mm_max['rain'])}일·{B.n1(a.mm_max['mm'])}mm, {b.ko} {B.n1(b.mm_max['rain'])}일·{B.n1(b.mm_max['mm'])}mm예요.")

    def st(c: CFacts) -> str:
        if c.mode == "station":
            return f"{c.ko}: {B.station_display(c.station)} {c.dist}km"
        return f"{c.ko}: 지역 보정 평년값, {B.station_display(c.station)} {c.dist}km"

    dates = {
        "title": "데이터와 시점",
        "lines": [
            f"데이터 집계: 2026-01 · NASA POWER 일자료 2016–2025(10년 주간 평균) · WMO 1991–2020 기후평년값({st(a)} · {st(b)}).",
            f"비 오는 날은 하루 1mm 이상 온 날이고, 주차는 1월 1일부터 세요({w}주차 = {week_dates(w, 'ko')}). 전체 방법은 /ko/data.",
            "페이지 검토·갱신: 2026-12 · 데이터는 연 1회 갱신하며 다음 갱신은 2027-01이에요.",
        ],
    }

    more = a if a.annual_mm >= b.annual_mm else b
    less = b if more is a else a
    faq = []
    faq.append({
        "q": f"같은 주인데 {josa(more.ko, '은는')} 왜 {less.ko}보다 비가 많이 오나요?",
        "a": f"이 페이지는 원인 대신 10년 주간 평균값을 보여줘요. 숫자를 보면 격차가 일관돼요. {wl}({w}주차)에 {josa(more.ko, '은는')} 주당 비 {B.n1(more.k(w)['rain'])}일·{B.n1(more.k(w)['mm'])}mm로 {less.ko}({B.n1(less.k(w)['rain'])}일·{B.n1(less.k(w)['mm'])}mm)와 차이가 나고, 가장 비 많은 주는 {B.wlabel(more.mm_max['w'], 'ko')} {B.n1(more.mm_max['mm'])}mm예요. 연간으로는 {B.n1(more.annual_rain)}일·{int(round(more.annual_mm)):,}mm vs {int(round(less.annual_mm)):,}mm예요.",
    })
    if flip_weeks:
        fq = f"{josa(Lo.ko, '이가')} {A.ko}보다 건조한 주가 있긴 한가요?"
        fa = f"비일수에서만, 그것도 {len(flip_weeks)}주뿐이에요. " + "; ".join(f"{B.wlabel(x, 'ko')}({x}주차) {B.n1(Lo.k(x)['rain'])}일 vs {B.n1(A.k(x)['rain'])}일, {B.n1(Lo.k(x)['mm'])}mm vs {B.n1(A.k(x)['mm'])}mm" for x in flip_weeks[:3]) + "예요. 강수량 기준으로는 1년 내내 " + ("엇비슷해요." if mA == mB else f"{a.ko if mA > mB else b.ko} 쪽이 적어요.")
    else:
        fq = f"{josa(Lo.ko, '이가')} {A.ko}보다 건조한 주가 있긴 한가요?"
        fa = f"아니요, 52주 어느 주에도 비일수 기준으로 {josa(Lo.ko, '이가')} {josa(A.ko, '을를')} 앞서지 못해요. 52주 중 {josa(a.ko, '이가')} {len(pf['days_a'])}주, {josa(b.ko, '이가')} {len(pf['days_b'])}주에서 비일수가 적고 {len(pf['ties'])}주는 같아요. 강수량은 {josa(a.ko, '이가')} {len(pf['mm_a'])}주, {josa(b.ko, '이가')} {len(pf['mm_b'])}주에서 적어요."
    faq.append({"q": fq, "a": fa})

    return {
        "verdict": verdict,
        "table": table_block(a, b, w, pf, "ko"),
        "reversalTitle": "유리한 쪽이 바뀌는 주, 바뀌지 않는 주",
        "reversal": [p1, p2, p3],
        "whoTitle": "이런 여행자에게",
        "who": who,
        "dates": dates,
        "faq": {"title": f"{a.ko} vs {b.ko} 질문", "faq": faq},
    }


def load_pairs() -> list[str]:
    src = ALLOWLIST.read_text(encoding="utf-8")
    seg = src[src.index("PROTECTED_COMPARE_PAIRS"): src.index("const PROTECTED =")]
    return re.findall(r'"([a-z0-9-]+-vs-[a-z0-9-]+)"', seg)


def canonical_week(a: CFacts, b: CFacts) -> int:
    """lib/compare-pairs.ts pairWeek: drier city's dry.a (rain lower; ties -> a)."""
    return a.dry["a"] if a.dry["rain"] <= b.dry["rain"] else b.dry["a"]


def main() -> None:
    data = json.loads(WEEKLY.read_text(encoding="utf-8"))
    cities = {c["slug"]: c for c in data["cities"]}
    pairs = load_pairs()
    out = {"meta": {"generated": "2026-12-21", "dataSource": "wheresunny/data/weekly.json (meta.generated 2026-12-11)", "dataAggregation": "2026-01 · NASA POWER 2016–2025 · WMO 1991–2020", "pageReviewUpdate": "2026-12", "pairs": pairs}, "pairs": {}}
    for pn in pairs:
        sa, sb = pn.split("-vs-", 1)
        a, b = CFacts(cities[sa]), CFacts(cities[sb])
        w = canonical_week(a, b)
        pf = compute_pair(a, b, w)
        seed = int(hashlib.sha256(f"{pn}|compare|v1".encode()).hexdigest(), 16) % (2 ** 32)
        out["pairs"][pn] = {"a": sa, "b": sb, "week": w, "en": text_en(a, b, w, pf, random.Random(seed)), "ko": text_ko(a, b, w, pf, random.Random(seed + 1))}
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    def ns(x) -> int:
        return len(re.sub(r"\s", "", json.dumps(x, ensure_ascii=False)))
    for lang in ("en", "ko"):
        lens = []
        for pn, v in out["pairs"].items():
            x = v[lang]
            txt = " ".join([
                x["verdict"]["line"], x["verdict"]["evidence"], x["verdict"]["detail"],
                " ".join(" ".join(r) for r in x["table"]["rows"]), x["table"]["note"],
                " ".join(x["reversal"]), " ".join(x["who"]), " ".join(x["dates"]["lines"]),
                " ".join(f["q"] + " " + f["a"] for f in x["faq"]["faq"]),
            ])
            lens.append(len(re.sub(r"\s", "", txt)))
        print(f"{lang} compare body nospace: min {min(lens)} max {max(lens)} avg {sum(lens)//len(lens)}")
    print("wrote", OUT)


if __name__ == "__main__":
    main()
