#!/usr/bin/env python3
"""WhereSunny Phase 2 — 보호 비교 16쌍 EN/KO SSR 심층 본문 생성기 (슬림판).

`wheresunny/lib/seo-allowlist.ts`의 PROTECTED_COMPARE_PAIRS 16쌍을 대표 주차
(`canonicalCompare`: 건조기가 먼저 시작하는 도시의 dry.a)에서 비교한다. 모든 수치는
`wheresunny/data/weekly.json`에서 계산하며, 출력은 `wheresunny/data/phase2-compares.json`.

2026-12-21 슬림화: 1,500자짜리 `reversal` 장문 프로즈와 억지 FAQ(2문항×16쌍×2언어)를
전면 삭제하고, `verdict`(두 줄) · 10행 표(`table`) · `who` 4줄 · `dates`만 남긴다.
`verdict`의 문장과 승자는 비교 화면 상단 카드(`lib/compare-verdict.ts`)와 같은 규칙
(gap < 0.6 이면 낮 기온, 그 안에서도 기온차 < 4 이면 무승부, 둘 다 우기면 우기 판정)으로
계산해 상단 요약과 아래 결론이 어긋나지 않게 맞춘다.

실행: python3 wheresunny/scripts/build_phase2_compares.py
"""
from __future__ import annotations

import json
import math
import re
from datetime import timedelta
from pathlib import Path

import build_phase2_cities as B

ROOT = Path(__file__).resolve().parent.parent
WEEKLY = ROOT / "data" / "weekly.json"
ALLOWLIST = ROOT / "lib" / "seo-allowlist.ts"
OUT = ROOT / "data" / "phase2-compares.json"

MINUS = B.MINUS

# same thresholds as lib/compare-verdict.ts
CLEAR_GAP = 0.6
CLEAR_TEMP = 4.0
WET_DAYS = 3.0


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


def pct(x: float) -> int:
    return jsround(x * 100)


def jsround(x: float) -> int:
    """Math.round — halves away from zero (Python's round() is banker's)."""
    return int(math.floor(x + 0.5)) if x >= 0 else -int(math.floor(-x + 0.5))


def t1(x: float) -> str:
    v = B.half_up(x, 1)
    txt = f"{abs(v):.1f}"
    return f"{MINUS}{txt}" if v < 0 else txt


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


def pair_state(a: CFacts, b: CFacts, w: int) -> tuple[str, str | None]:
    """(case, better) — the same rule as lib/compare-verdict.ts compareVerdict().

    case: "tie" (rain and temperature both close), "wet" (both in wet season and one
    city clearly drier), "temp" (rain level, afternoons differ) or "clear" (one city
    clearly drier). `better` is "a" or "b" (None on a tie).
    """
    ka, kb = a.k(w), b.k(w)
    gap = abs(ka["rain"] - kb["rain"])
    temp_gap = abs(ka["tmax"] - kb["tmax"])
    if ka["rain"] == kb["rain"]:
        rain_win = "a" if ka["mm"] <= kb["mm"] else "b"
    else:
        rain_win = "a" if ka["rain"] < kb["rain"] else "b"
    temp_win = "a" if abs(ka["tmax"] - 22) <= abs(kb["tmax"] - 22) else "b"
    if gap < CLEAR_GAP and temp_gap < CLEAR_TEMP:
        return "tie", None
    better = rain_win if gap >= CLEAR_GAP else temp_win
    if gap >= CLEAR_GAP and min(ka["rain"], kb["rain"]) >= WET_DAYS:
        return "wet", better
    if gap < CLEAR_GAP:
        return "temp", better
    return "clear", better


def shared_ideal(a: CFacts, b: CFacts) -> tuple[list[int], list[dict]]:
    shared = sorted(set(a.ideal_weeks) & set(b.ideal_weeks))
    return shared, B.cyclic_runs(shared)


def run_weeks(r: dict) -> list[int]:
    """weeks of a cyclic run, from r['a'] through r['b'] (wraps 52 → 1)."""
    return [((r["a"] - 1 + i) % 52) + 1 for i in range(r["len"])]


def shared_run_phrase(sr: dict, n_shared: int, lang: str) -> str:
    """'from Oct W4 – Mar W3 (22 weeks)' — or, when the shared Ideal weeks spread
    beyond the longest run, 'share 9 ☀️ Ideal weeks, the longest run Dec W4 – Jan W3 (4 weeks)'."""
    ko = lang == "ko"
    span = B.rlabel(sr["a"], sr["b"], lang)
    if n_shared == sr["len"]:
        return (
            f"두 도시 모두 {span}({sr['len']}주) ☀️ 아주 맑음이에요"
            if ko
            else f"both are ☀️ Ideal from {span} ({sr['len']} weeks)"
        )
    return (
        f"두 도시가 함께 ☀️ 아주 맑음인 주는 {n_shared}주이고, 가장 긴 구간은 {span}({sr['len']}주)예요"
        if ko
        else f"the two cities share {n_shared} ☀️ Ideal weeks; the longest run is {span} ({sr['len']} weeks)"
    )


def verdict_block(a: CFacts, b: CFacts, w: int, case: str, better: str | None, lang: str) -> dict:
    """The verdict — two lines, worded exactly as lib/compare-verdict.ts does at the same week."""
    ko = lang == "ko"
    wt = week_title(w, lang)
    ka, kb = a.k(w), b.k(w)
    title = "결론 — 두 줄" if ko else "The verdict — two lines"

    if case == "tie":
        return {
            "title": title,
            "line": f"{wt}엔 두 도시 날씨가 거의 비슷해요" if ko else f"Weather is nearly a tie in {wt}",
            "evidence": (
                "비 올 확률과 기온 차이가 크지 않아 일정에 맞춰 고르셔도 좋아요"
                if ko
                else "Rain chances and temperatures are very close — pick based on your trip vibe."
            ),
        }

    A, Lo = (a, b) if better == "a" else (b, a)
    kw, kl = (ka, kb) if better == "a" else (kb, ka)
    wname, lname = (A.ko, Lo.ko) if ko else (A.en, Lo.en)
    gap = abs(ka["rain"] - kb["rain"])

    if case == "wet":
        days = max(1, jsround(gap))
        if ko:
            line = f"{wt}는 두 곳 다 우기예요. 그나마 비가 주 {days}일 적은 {josa(wname, '이가')} 나아요"
            evidence = f"{wname} 주 {t1(kw['rain'])}일 · {lname} 주 {t1(kl['rain'])}일 — 어느 쪽이든 우산은 챙기세요"
        else:
            line = f"Both are in wet season in {wt}, but {wname} edges ahead with {days} fewer rainy {'day' if days == 1 else 'days'}/wk."
            evidence = f"{wname} {t1(kw['rain'])} · {lname} {t1(kl['rain'])} rainy days a week — pack rain gear either way."
        return {"title": title, "line": line, "evidence": evidence}

    if case == "temp":
        if ko:
            line = f"{wt}엔 {josa(wname, '이가')} 훨씬 쾌적해요"
            evidence = f"비는 비슷해도 낮 기온이 {wname} 쪽이 여행하기 좋아요"
        else:
            line = f"{wname} is the clear winner for {wt}"
            evidence = f"Rain is a wash — the daytime high strongly favours {wname}."
        return {"title": title, "line": line, "evidence": evidence}

    # clear — one city meaningfully drier this week
    percent = min(99, jsround((1 - kw["rain"] / kl["rain"]) * 100)) if kl["rain"] > 0 else 0
    fewer = max(1, jsround(gap))
    look_flat = kl["rain"] < 1.0
    if ko:
        line = f"{wt}엔 {josa(wname, '이가')} 훨씬 쾌적해요"
        evidence = (
            f"두 곳 다 비 걱정이 적은 시기예요 ({wname} 주 {t1(kw['rain'])}일 · {lname} 주 {t1(kl['rain'])}일)"
            if look_flat
            else f"{lname}보다 비 올 확률이 {percent}% 낮고, 비 오는 날도 주 {fewer}일 적어요"
        )
    else:
        line = f"{wname} is the clear winner for {wt}"
        evidence = (
            f"Both are dry this week ({wname} {t1(kw['rain'])} · {lname} {t1(kl['rain'])} rainy days/wk)."
            if look_flat
            else f"{percent}% less likely to rain than {lname} — {fewer} fewer rainy {'day' if fewer == 1 else 'days'} a week."
        )
    return {"title": title, "line": line, "evidence": evidence}


def who_block(a: CFacts, b: CFacts, w: int, case: str, better: str | None, lang: str) -> tuple[str, list[str]]:
    ko = lang == "ko"
    wt = week_title(w, lang)
    ka, kb = a.k(w), b.k(w)
    shared, shared_runs = shared_ideal(a, b)
    sr = shared_runs[0] if shared_runs else None
    who: list[str] = []

    tie = case == "tie"
    A, Lo = (a, b) if better == "a" else (b, a)
    # a tie has no winner: the pair order (a, b) is the order of every sentence
    na, nb = (a.ko, b.ko) if ko else (a.en, b.en)
    wname, lname = (na, nb) if tie else ((A.ko, Lo.ko) if ko else (A.en, Lo.en))
    kw, kl = (ka, kb) if tie else ((ka, kb) if better == "a" else (kb, ka))

    # ---------------- 1. fixed dates
    if tie:
        who.append(
            f"**{wt}({w}주차) 날짜가 고정이라면 두 도시가 거의 비슷해요.** 비일수 {B.n1(ka['rain'])}일 vs {B.n1(kb['rain'])}일, 강수량 {B.n1(ka['mm'])}mm vs {B.n1(kb['mm'])}mm, 일일 강수확률 {pct(ka['rainProb'])}% vs {pct(kb['rainProb'])}%, 쾌적도 {jsround(ka['score'])}점 vs {jsround(kb['score'])}점이에요. 비와 기온이 비슷하니 일정에 맞춰 고르셔도 좋아요."
            if ko
            else f"**Fixed {wt} dates (w{w}): the two cities are nearly a tie.** {B.n1(ka['rain'])} vs {B.n1(kb['rain'])} rainy days, {B.n1(ka['mm'])} vs {B.n1(kb['mm'])} mm, {pct(ka['rainProb'])}% vs {pct(kb['rainProb'])}% daily rain chance, {jsround(ka['score'])} vs {jsround(kb['score'])} comfort — rain and temperature are close enough that the calendar does not pick for you."
        )
    elif case == "temp":
        who.append(
            f"**{wt}({w}주차) 날짜가 고정이라면 {wname}.** 비는 비슷해요(비일수 {B.n1(kw['rain'])}일 vs {B.n1(kl['rain'])}일). 낮 기온이 {t1(kw['tmax'])}°C vs {t1(kl['tmax'])}°C로 {wname} 쪽이 여행하기 좋아요."
            if ko
            else f"**Fixed {wt} dates (w{w}): pick {wname}.** Rain is a wash ({B.n1(kw['rain'])} vs {B.n1(kl['rain'])} rainy days) — the daytime high decides: {t1(kw['tmax'])}°C vs {t1(kl['tmax'])}°C."
        )
    else:
        wins_all = (
            kw["rain"] < kl["rain"]
            and kw["mm"] < kl["mm"]
            and kw["rainProb"] < kl["rainProb"]
            and kw["score"] >= kl["score"]
        )
        if case == "wet":
            who.append(
                f"**{wt}({w}주차) 날짜가 고정이라면 {wname}.** 두 곳 다 우기지만 비일수 {B.n1(kw['rain'])}일 vs {B.n1(kl['rain'])}일, 강수량 {B.n1(kw['mm'])}mm vs {B.n1(kl['mm'])}mm, 일일 강수확률 {pct(kw['rainProb'])}% vs {pct(kl['rainProb'])}%, 쾌적도 {jsround(kw['score'])}점 vs {jsround(kl['score'])}점으로 {wname} 쪽이 나아요. 어느 쪽이든 우산은 챙기세요."
                if ko
                else f"**Fixed {wt} dates (w{w}): pick {wname}, the lesser of two wet weeks.** {B.n1(kw['rain'])} vs {B.n1(kl['rain'])} rainy days, {B.n1(kw['mm'])} vs {B.n1(kl['mm'])} mm, {pct(kw['rainProb'])}% vs {pct(kl['rainProb'])}% daily rain chance, {jsround(kw['score'])} vs {jsround(kl['score'])} comfort. Pack rain gear either way."
            )
        elif wins_all:
            who.append(
                f"**{wt}({w}주차) 날짜가 고정이라면 {wname}.** 비일수 {B.n1(kw['rain'])}일 vs {B.n1(kl['rain'])}일, 강수량 {B.n1(kw['mm'])}mm vs {B.n1(kl['mm'])}mm, 일일 강수확률 {pct(kw['rainProb'])}% vs {pct(kl['rainProb'])}%, 쾌적도 {jsround(kw['score'])}점 vs {jsround(kl['score'])}점으로 앞서요."
                if ko
                else f"**Fixed {wt} dates (w{w}): pick {wname}.** It wins the week on the headline numbers — {B.n1(kw['rain'])} vs {B.n1(kl['rain'])} rainy days, {B.n1(kw['mm'])} vs {B.n1(kl['mm'])} mm, {pct(kw['rainProb'])}% vs {pct(kl['rainProb'])}% daily rain chance, {jsround(kw['score'])} vs {jsround(kl['score'])} comfort."
            )
        else:
            # a clear rain win that still loses one of the other columns — quote the rain only
            who.append(
                f"**{wt}({w}주차) 날짜가 고정이라면 {wname}.** 비일수 {B.n1(kw['rain'])}일 vs {B.n1(kl['rain'])}일, 강수량 {B.n1(kw['mm'])}mm vs {B.n1(kl['mm'])}mm, 일일 강수확률 {pct(kw['rainProb'])}% vs {pct(kl['rainProb'])}%로 비가 적어요."
                if ko
                else f"**Fixed {wt} dates (w{w}): pick {wname}.** It is the drier of the two — {B.n1(kw['rain'])} vs {B.n1(kl['rain'])} rainy days, {B.n1(kw['mm'])} vs {B.n1(kl['mm'])} mm, {pct(kw['rainProb'])}% vs {pct(kl['rainProb'])}% daily rain chance."
            )

    # ---------------- 2. flexible dates
    if shared and sr:
        lead = shared_run_phrase(sr, len(shared), lang)
        if tie:
            who.append(
                f"**날짜가 유동적이라면 도시보다 주간을 먼저 보세요.** {lead}."
                if ko
                else f"**Flexible dates: the window matters more than the city.** {lead[0].upper() + lead[1:]}."
            )
        else:
            rw = run_weeks(sr)
            a_in = max(rw, key=lambda x: (A.k(x)["rain"], A.k(x)["mm"]))
            l_in = min(rw, key=lambda x: (Lo.k(x)["rain"], Lo.k(x)["mm"]))
            if ko:
                who.append(
                    f"**날짜가 유동적이라면 도시보다 주간을 먼저 보세요.** {lead}. 그 구간에서 {A.ko}의 가장 비 잦은 주는 {B.wlabel(a_in, 'ko')}({B.n1(A.k(a_in)['rain'])}일·{B.n1(A.k(a_in)['mm'])}mm), {Lo.ko}의 가장 건조한 주는 {B.wlabel(l_in, 'ko')}({B.n1(Lo.k(l_in)['rain'])}일·{B.n1(Lo.k(l_in)['mm'])}mm)예요."
                )
            else:
                who.append(
                    f"**Flexible dates: the window matters more than the city.** {lead[0].upper() + lead[1:]} — inside that run {A.en}'s wettest week is {B.wlabel(a_in, 'en')} ({B.n1(A.k(a_in)['rain'])} days, {B.n1(A.k(a_in)['mm'])} mm) and {Lo.en}'s driest is {B.wlabel(l_in, 'en')} ({B.n1(Lo.k(l_in)['rain'])} days, {B.n1(Lo.k(l_in)['mm'])} mm)."
                )
    else:
        # no shared Ideal week (or shared weeks that never form a run): compare the two dry runs
        if ko:
            who.append(
                f"**날짜가 유동적이라면 두 도시가 함께 ☀️ 아주 맑음인 주는 한 주도 없어요.** 가장 맑은 구간은 {A.ko} {B.rlabel(A.dry['a'], A.dry['b'], 'ko')} · 주당 {B.n1(A.dry['rain'])}일 · {B.n1(A.dry['mm'])}mm, {Lo.ko} {B.rlabel(Lo.dry['a'], Lo.dry['b'], 'ko')} · 주당 {B.n1(Lo.dry['rain'])}일 · {B.n1(Lo.dry['mm'])}mm예요."
                if not tie
                else f"**날짜가 유동적이라면 두 도시가 함께 ☀️ 아주 맑음인 주는 한 주도 없어요.** 가장 맑은 구간은 {a.ko} {B.rlabel(a.dry['a'], a.dry['b'], 'ko')} · 주당 {B.n1(a.dry['rain'])}일 · {B.n1(a.dry['mm'])}mm, {b.ko} {B.rlabel(b.dry['a'], b.dry['b'], 'ko')} · 주당 {B.n1(b.dry['rain'])}일 · {B.n1(b.dry['mm'])}mm예요."
            )
        else:
            who.append(
                f"**Flexible dates: the two cities share no ☀️ Ideal week.** {A.en}'s clearest stretch is {B.rlabel(A.dry['a'], A.dry['b'], 'en')} ({B.n1(A.dry['rain'])} days/wk, {B.n1(A.dry['mm'])} mm) against {Lo.en}'s {B.rlabel(Lo.dry['a'], Lo.dry['b'], 'en')} ({B.n1(Lo.dry['rain'])} days/wk, {B.n1(Lo.dry['mm'])} mm)."
                if not tie
                else f"**Flexible dates: the two cities share no ☀️ Ideal week.** {a.en}'s clearest stretch is {B.rlabel(a.dry['a'], a.dry['b'], 'en')} ({B.n1(a.dry['rain'])} days/wk, {B.n1(a.dry['mm'])} mm); {b.en}'s is {B.rlabel(b.dry['a'], b.dry['b'], 'en')} ({B.n1(b.dry['rain'])} days/wk, {B.n1(b.dry['mm'])} mm)."
            )

    # ---------------- 3. cooler vs warmer afternoon
    cooler = a if a.tmax_mean < b.tmax_mean else b
    warmer = b if cooler is a else a
    cname, wmname = (cooler.ko, warmer.ko) if ko else (cooler.en, warmer.en)
    if t1(cooler.tmax_mean) == t1(warmer.tmax_mean):
        who.append(
            f"**연평균 낮 최고는 두 도시 모두 {t1(cooler.tmax_mean)}°C로 비슷해요.** 선택한 주의 낮 최고는 {na} {t1(ka['tmax'])}°C, {nb} {t1(kb['tmax'])}°C예요."
            if ko
            else f"**The two cities average about the same afternoon high over the year ({t1(cooler.tmax_mean)}°C).** In the chosen week the afternoon is {t1(ka['tmax'])}°C in {na} vs {t1(kb['tmax'])}°C in {nb}."
        )
    else:
        who.append(
            f"**낮이 선선한 쪽을 원한다면 {cname}.** 선택한 주의 낮 최고는 {na} {t1(ka['tmax'])}°C, {nb} {t1(kb['tmax'])}°C이고, 연평균 낮 최고는 {cname} {t1(cooler.tmax_mean)}°C vs {wmname} {t1(warmer.tmax_mean)}°C예요."
            if ko
            else f"**You want the cooler afternoon: {cname}.** In the chosen week the afternoon is {t1(ka['tmax'])}°C in {na} vs {t1(kb['tmax'])}°C in {nb}; over the year the average daytime high is {t1(cooler.tmax_mean)}°C in {cname} against {t1(warmer.tmax_mean)}°C in {wmname}."
        )

    # ---------------- 4. wettest week of the year
    both_wet = min(a.mm_max["rain"], b.mm_max["rain"]) >= WET_DAYS
    if both_wet:
        who.append(
            f"**날짜가 우기에 걸렸다면({na} {B.wlabel(a.mm_max['w'], 'ko')}, {nb} {B.wlabel(b.mm_max['w'], 'ko')}) 어느 쪽도 건조하지 않아요.** {na} {B.n1(a.mm_max['rain'])}일·{B.n1(a.mm_max['mm'])}mm, {nb} {B.n1(b.mm_max['rain'])}일·{B.n1(b.mm_max['mm'])}mm예요."
            if ko
            else f"**Your dates land in the wet half ({na} {B.wlabel(a.mm_max['w'], 'en')}, {nb} {B.wlabel(b.mm_max['w'], 'en')}): expect rain whichever you choose.** {na} {B.n1(a.mm_max['rain'])} days · {B.n1(a.mm_max['mm'])} mm, {nb} {B.n1(b.mm_max['rain'])} days · {B.n1(b.mm_max['mm'])} mm."
        )
    else:
        who.append(
            f"**1년 중 가장 비 많은 주({na} {B.wlabel(a.mm_max['w'], 'ko')}, {nb} {B.wlabel(b.mm_max['w'], 'ko')})도 한쪽은 잦지 않아요.** {na} {B.n1(a.mm_max['rain'])}일·{B.n1(a.mm_max['mm'])}mm, {nb} {B.n1(b.mm_max['rain'])}일·{B.n1(b.mm_max['mm'])}mm예요."
            if ko
            else f"**Even the wettest week of the year stays light in one city ({na} {B.wlabel(a.mm_max['w'], 'en')}, {nb} {B.wlabel(b.mm_max['w'], 'en')}).** {na} {B.n1(a.mm_max['rain'])} days · {B.n1(a.mm_max['mm'])} mm, {nb} {B.n1(b.mm_max['rain'])} days · {B.n1(b.mm_max['mm'])} mm."
        )

    return ("이런 여행자에게" if ko else "Who should pick which"), who


def table_block(a: CFacts, b: CFacts, w: int, lang: str) -> dict:
    en = lang == "en"
    ka, kb = a.k(w), b.k(w)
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
            [f"{wl} trip comfort", f"{jsround(ka['score'])} / 100", f"{jsround(kb['score'])} / 100"],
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
            [f"{wl} 여행 쾌적도", f"{jsround(ka['score'])}점 / 100점", f"{jsround(kb['score'])}점 / 100점"],
            ["1년 중 가장 맑은 주간", f"{B.rlabel(a.dry['a'], a.dry['b'], 'ko')} · 주당 {v(a.dry['rain'])}일 · {v(a.dry['mm'])}mm", f"{B.rlabel(b.dry['a'], b.dry['b'], 'ko')} · 주당 {v(b.dry['rain'])}일 · {v(b.dry['mm'])}mm"],
            ["비 잦은 우기", f"{B.rlabel(a.wet['a'], a.wet['b'], 'ko')} · 주당 {v(a.wet['rain'])}일 · {v(a.wet['mm'])}mm", f"{B.rlabel(b.wet['a'], b.wet['b'], 'ko')} · 주당 {v(b.wet['rain'])}일 · {v(b.wet['mm'])}mm"],
            ["가장 비 많은 한 주", f"{B.wlabel(a.mm_max['w'], 'ko')}({a.mm_max['w']}주차) · {v(a.mm_max['rain'])}일 · {v(a.mm_max['mm'])}mm", f"{B.wlabel(b.mm_max['w'], 'ko')}({b.mm_max['w']}주차) · {v(b.mm_max['rain'])}일 · {v(b.mm_max['mm'])}mm"],
            ["🌧️ 비 잦음 등급 주 수", f"52주 중 {a.wet_count}주", f"52주 중 {b.wet_count}주"],
            ["연간 비일수 / 강수량", f"{v(a.annual_rain)}일 · {int(round(a.annual_mm)):,}mm", f"{v(b.annual_rain)}일 · {int(round(b.annual_mm)):,}mm"],
        ]
        note = "'가장 맑은 주간'과 '비 잦은 우기'는 4~14주 연속 구간 가운데 평균 비일수가 가장 적고 많은 구간이고, 나머지 줄은 선택한 주간 자체나 52주 합계예요."
    return {"title": title, "caption": cap, "head": head, "rows": rows, "note": note}


def dates_block(a: CFacts, b: CFacts, w: int, lang: str) -> dict:
    def st(c: CFacts) -> str:
        if c.mode == "station":
            return f"{c.en}: {B.station_display(c.station)}, {c.dist} km" if lang == "en" else f"{c.ko}: {B.station_display(c.station)} {c.dist}km"
        return (
            f"{c.en}: regional normals, {B.station_display(c.station)}, {c.dist} km"
            if lang == "en"
            else f"{c.ko}: 지역 보정 평년값, {B.station_display(c.station)} {c.dist}km"
        )

    if lang == "en":
        return {
            "title": "Data and dates",
            "lines": [
                f"Data aggregated: 2026-01 · NASA POWER daily data 2016–2025 (10-year weekly normals) · WMO Climatological Standard Normals 1991–2020 ({st(a)}; {st(b)}).",
                f"A rainy day is 1 mm or more; weeks run from 1 January (w{w} = {week_dates(w, 'en')}). Full method: /data.",
                "Page reviewed and updated: 2026-12 · The data is rebuilt once a year; the next rebuild is 2027-01.",
            ],
        }
    return {
        "title": "데이터와 시점",
        "lines": [
            f"데이터 집계: 2026-01 · NASA POWER 일자료 2016–2025(10년 주간 평균) · WMO 1991–2020 기후평년값({st(a)} · {st(b)}).",
            f"비 오는 날은 하루 1mm 이상 온 날이고, 주차는 1월 1일부터 세요({w}주차 = {week_dates(w, 'ko')}). 전체 방법은 /ko/data.",
            "페이지 검토·갱신: 2026-12 · 데이터는 연 1회 갱신하며 다음 갱신은 2027-01이에요.",
        ],
    }


def text_pair(a: CFacts, b: CFacts, w: int, lang: str) -> dict:
    case, better = pair_state(a, b, w)
    who_title, who = who_block(a, b, w, case, better, lang)
    return {
        "verdict": verdict_block(a, b, w, case, better, lang),
        "table": table_block(a, b, w, lang),
        "whoTitle": who_title,
        "who": who,
        "dates": dates_block(a, b, w, lang),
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
    out = {
        "meta": {
            "generated": "2026-12-21",
            "dataSource": "wheresunny/data/weekly.json (meta.generated 2026-12-11)",
            "dataAggregation": "2026-01 · NASA POWER 2016–2025 · WMO 1991–2020",
            "pageReviewUpdate": "2026-12",
            "pairs": pairs,
        },
        "pairs": {},
    }
    for pn in pairs:
        sa, sb = pn.split("-vs-", 1)
        a, b = CFacts(cities[sa]), CFacts(cities[sb])
        w = canonical_week(a, b)
        out["pairs"][pn] = {
            "a": sa,
            "b": sb,
            "week": w,
            "en": text_pair(a, b, w, "en"),
            "ko": text_pair(a, b, w, "ko"),
        }
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")

    def ns(x) -> int:
        return len(re.sub(r"\s", "", json.dumps(x, ensure_ascii=False)))

    for lang in ("en", "ko"):
        lens = []
        for pn, v in out["pairs"].items():
            x = v[lang]
            txt = " ".join([
                x["verdict"]["line"], x["verdict"]["evidence"],
                " ".join(" ".join(r) for r in x["table"]["rows"]), x["table"]["note"],
                " ".join(x["who"]), " ".join(x["dates"]["lines"]),
            ])
            lens.append(len(re.sub(r"\s", "", txt)))
        print(f"{lang} compare body nospace: min {min(lens)} max {max(lens)} avg {sum(lens)//len(lens)}")
    print("wrote", OUT)


if __name__ == "__main__":
    main()
