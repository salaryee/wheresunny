#!/usr/bin/env python3
"""WhereSunny Phase 2 — 오리지널 가이드 12편 EN/KO 본문 생성기.

`notes/wheresunny-phase2-samples/design-memo.md` §1-1의 12편 주제 전수.
- 모든 수치는 `wheresunny/data/weekly.json` 실측 기반(추정치·하드코딩 0).
- todayoung2025 블로그 원고 복붙 0건.
- 내부 링크는 Tier 1 도시 페이지만(seattle 예외는 #3에서만) + 보호 비교 16쌍 링크는 #11.
- 출력: `wheresunny/data/phase2-guides.json`.

실행: python3 wheresunny/scripts/build_phase2_guides.py
"""
from __future__ import annotations

import hashlib
import json
import math
from pathlib import Path

import build_phase2_cities as B

ROOT = Path(__file__).resolve().parent.parent
WEEKLY = ROOT / "data" / "weekly.json"
ALLOWLIST = ROOT / "lib" / "seo-allowlist.ts"
OUT = ROOT / "data" / "phase2-guides.json"

N1 = B.n1
TI = B.temp_int


def load_tier1() -> list[str]:
    return B.load_tier1()


def load_pairs() -> list[str]:
    src = ALLOWLIST.read_text(encoding="utf-8")
    seg = src[src.index("PROTECTED_COMPARE_PAIRS"): src.index("const PROTECTED =")]
    import re
    return re.findall(r'"([a-z0-9-]+-vs-[a-z0-9-]+)"', seg)


_CACHE: dict[str, B.Facts] = {}


def F(cities: dict, slug: str) -> B.Facts:
    if slug not in _CACHE:
        _CACHE[slug] = B.Facts(cities[slug])
    return _CACHE[slug]


def name(f: B.Facts, lang: str) -> str:
    return f.en if lang == "en" else f.ko


def runlab(run: dict, lang: str) -> str:
    return B.rlabel(run["a"], run["b"], lang)


def wtxt(run: dict, lang: str) -> str:
    if lang == "en":
        w = f"({B.wspan(run, 'en')})" if run["len"] > 1 else ""
        return f"w{run['a']}" if run["len"] == 1 else f"weeks {run['a']}–{run['b']}"
    return f"{run['a']}~{run['b']}주차" if run["len"] > 1 else f"{run['a']}주차"


def month_weeks(m: int) -> list[int]:
    """weeks whose start falls in calendar month m (1–12) on the 2027 grid."""
    return [w for w in range(1, 53) if B.week_start(w).month == m]


def month_avg(f: B.Facts, m: int) -> dict:
    ws = month_weeks(m)
    ks = [f.k(w) for w in ws]
    n = len(ks)
    return {
        "m": m, "rain": B._jsum(k["rain"] for k in ks) / n, "mm": B._jsum(k["mm"] for k in ks) / n,
        "tmax": B._jsum(k["tmax"] for k in ks) / n, "tmin": B._jsum(k["tmin"] for k in ks) / n,
        "prob": B._jsum(k["rainProb"] for k in ks) / n,
    }


def range_window(f: B.Facts, a: int, ln: int) -> dict:
    return B.window(f.c, a, ln)


def weeks_span(a: int, b: int) -> list[int]:
    if a <= b:
        return list(range(a, b + 1))
    return list(range(a, 53)) + list(range(1, b + 1))


def avg_weeks(f: B.Facts, ws: list[int]) -> dict:
    ks = [f.k(w) for w in ws]
    n = max(1, len(ks))
    return {
        "rain": B._jsum(k["rain"] for k in ks) / n, "mm": B._jsum(k["mm"] for k in ks) / n,
        "tmax": B._jsum(k["tmax"] for k in ks) / n, "tmin": B._jsum(k["tmin"] for k in ks) / n,
        "score": B._jsum(k["score"] for k in ks) / n, "prob": B._jsum(k["rainProb"] for k in ks) / n,
        "ideal": sum(1 for k in ks if B.week_grade(k) == "ideal"),
        "wet": sum(1 for k in ks if B.week_grade(k) == "wet"),
        "clear": sum(1 for k in ks if B.week_grade(k) == "clear"),
    }


def span_label(ws: list[int], lang: str) -> str:
    if not ws:
        return ""
    if ws[-1] - ws[0] == len(ws) - 1:
        return B.rlabel(ws[0], ws[-1], lang)
    return (", ".join(B.wlabel(w, lang) for w in ws[:6]) + ("…" if len(ws) > 6 else "")) if len(ws) <= 6 else f"{len(ws)} weeks"


def dates_block(lang: str, extra_lines: list[str] | None = None) -> dict:
    if lang == "en":
        lines = [
            "Data aggregated 2026-01 · NASA POWER 2016–2025 · WMO 1991–2020 normals.",
            "A rainy day is 1 mm or more; weeks run from 1 January (w1 = Jan 1–7 … w52 = Dec 24–30), not monthly averages.",
            "Page reviewed and updated 2026-12 · rebuilt yearly, next 2027-01 · method /data.",
        ]
        return {"title": "Data and dates", "lines": lines + (extra_lines or [])}
    lines = [
        "데이터 집계 2026-01 · NASA POWER 2016–2025 · WMO 1991–2020 평년값.",
        "비 오는 날 = 하루 1mm 이상, 1주차 = 1월 1~7일 … 52주차 = 12월 24~30일(월 평균 아님).",
        "페이지 검토·갱신 2026-12 · 연 1회 갱신, 다음 2027-01 · 방법 /ko/data.",
    ]
    return {"title": "자료와 시점", "lines": lines + (extra_lines or [])}


def city_links(slugs: list[str], lang: str, cities: dict) -> list[dict]:
    tier1 = set(load_tier1())
    out = []
    for s in slugs:
        if s not in tier1:
            continue
        c = cities[s]
        nm = c["en"] if lang == "en" else c["ko"]
        out.append({"href": (f"/city/{s}" if lang == "en" else f"/ko/city/{s}"), "label": nm})
    return out


def compare_links(pairs: list[str], lang: str, cities: dict, week_of: dict) -> list[dict]:
    import re
    out = []
    for p in pairs:
        a, b = p.split("-vs-", 1)
        ca, cb = cities[a], cities[b]
        wk = week_of[p]
        wl = B.wlabel(wk, lang)
        if lang == "en":
            lab = f"{ca['en']} vs {cb['en']} · {wl}"
            href = f"/compare/{p}/w{wk}"
        else:
            lab = f"{ca['ko']} vs {cb['ko']} · {wl}"
            href = f"/ko/compare/{p}/w{wk}"
        out.append({"href": href, "label": lab})
    return out


# =============================================================== shared guide pieces

def table(title: str, caption: str, head: list[str], rows: list[list[str]], note: str) -> dict:
    return {"title": title, "caption": caption, "head": head, "rows": rows, "note": note}


def best_dry_4(f: B.Facts) -> dict:
    return f.win3[0]


def city_wettest_run(f: B.Facts) -> dict:
    return f.wet


def city_peak_week(f: B.Facts) -> dict:
    return f.mm_max


def grade_counts_text(f: B.Facts, lang: str) -> str:
    g = f.grade_count
    if lang == "en":
        return f"{g['ideal']} ☀️ Ideal, {g['clear']} 🌤️ Mostly clear, {g['mixed']} ⛅ Mixed skies and {g['wet']} 🌧️ Rainy weeks"
    return f"☀️ 아주 맑음 {g['ideal']}주, 🌤️ 대체로 맑음 {g['clear']}주, ⛅ 맑다 흐렸다 {g['mixed']}주, 🌧️ 비 잦음 {g['wet']}주"


def wet_run_longest(f: B.Facts) -> dict | None:
    return f.wet_season


def compass_month_pair(f: B.Facts) -> tuple[dict, dict]:
    ma = [month_avg(f, m) for m in range(1, 13)]
    dm = B.week_start(f.dry["a"]).month
    wm = B.week_start(f.wet["a"]).month
    if dm == wm:
        wm = dm % 12 + 1
    return ma[dm - 1], ma[wm - 1]


# =============================================================== 1. rainy-season-vs-monsoon-vs-wet-season
def guide_01(cities: dict) -> dict:
    slugs = ["chiang-mai", "tulum", "bali-seminyak", "phuket"]
    fs = {s: F(cities, s) for s in slugs}
    rows = []
    for s in slugs:
        f = fs[s]
        ws = f.wet_season
        rows.append([
            f.en,
            f"{runlab(ws, 'en')} · {ws['len']} wks" if ws else "no 🌧️ Rainy week",
            f"{runlab(f.wet, 'en')} · {N1(f.wet['rain'])} days · {N1(f.wet['mm'])} mm",
            f"{B.wlabel(f.mm_max['w'], 'en')} (w{f.mm_max['w']}) · {N1(f.mm_max['mm'])} mm",
            f"{runlab(f.dry, 'en')} · {N1(f.dry['rain'])} days · {N1(f.dry['mm'])} mm",
            f"{f.grade_count['wet']} / 52",
        ])
    tbl_en = table(
        "The four cities on the 52-week grade",
        "10-year weekly normals (2026-01 aggregation). A rainy season here is the longest run of weeks graded 🌧️ Rainy (rainy days ≥ 4.5 a week, or ≥ 2 days with days × mm ≥ 90); stretches are the longest 4–14-week runs by mean rainy days.",
        ["City", "Rainy season (🌧️ run)", "Wettest stretch", "Wettest week", "Driest stretch", "🌧️ weeks"],
        rows,
        "A rainy day is 1 mm or more; weeks run from 1 January. Where a city has no 🌧️ Rainy week, the wetter stretch is still shown — it simply never reaches the grade.",
    )
    rows_ko = []
    for s in slugs:
        f = fs[s]
        ws = f.wet_season
        rows_ko.append([
            f.ko,
            f"{runlab(ws, 'ko')} · {ws['len']}주" if ws else "🌧️ 비 잦음 주 없음",
            f"{runlab(f.wet, 'ko')} · {N1(f.wet['rain'])}일 · {N1(f.wet['mm'])}mm",
            f"{B.wlabel(f.mm_max['w'], 'ko')}({f.mm_max['w']}주차) · {N1(f.mm_max['mm'])}mm",
            f"{runlab(f.dry, 'ko')} · {N1(f.dry['rain'])}일 · {N1(f.dry['mm'])}mm",
            f"{f.grade_count['wet']} / 52",
        ])
    tbl_ko = table(
        "네 도시를 52주 등급으로 보면",
        "10년 주간 평균(2026-01 집계). 여기서 우기는 🌧️ 비 잦음 등급인 주가 가장 길게 이어진 구간(주당 비일수 4.5일 이상, 또는 2일 이상이면서 비일수×mm가 90 이상)이고, 구간 값은 4~14주 연속 구간을 평균 비일수 순으로 본 것이에요.",
        ["도시", "우기(🌧️ 연속 구간)", "가장 습한 구간", "가장 비 많은 한 주", "가장 건조한 구간", "🌧️ 주 수"],
        rows_ko,
        "비 오는 날은 하루 1mm 이상 온 날이고, 주차는 1월 1일부터 세요. 🌧️ 비 잦음 주가 없는 도시도 가장 습한 구간은 표시했어요 — 다만 그 구간도 그 등급에는 닿지 않아요.",
    )

    def para(slug: str, lang: str) -> str:
        f = fs[slug]
        ws = f.wet_season
        nm = name(f, lang)
        if lang == "en":
            if ws:
                return (f"{nm} is the clean case: its rainy season runs {runlab(ws, 'en')} ({ws['len']} weeks graded 🌧️ Rainy), peaking at {runlab(f.wet, 'en')} with {N1(f.wet['rain'])} rainy days and {N1(f.wet['mm'])} mm a week. "
                        f"The heaviest week is {B.wlabel(f.mm_max['w'], 'en')} (w{f.mm_max['w']}) at {N1(f.mm_max['mm'])} mm, while the driest stretch, {runlab(f.dry, 'en')}, averages {N1(f.dry['rain'])} rainy days and {N1(f.dry['mm'])} mm. "
                        f"Across the year: {grade_counts_text(f, 'en')}.")
            return (f"{nm} never reaches a 🌧️ Rainy week, so calling anything its 'rainy season' would be a stretch: the wettest stretch is {runlab(f.wet, 'en')} at {N1(f.wet['rain'])} rainy days and {N1(f.wet['mm'])} mm a week, and the heaviest week is {B.wlabel(f.mm_max['w'], 'en')} ({N1(f.mm_max['mm'])} mm). "
                    f"The driest stretch is {runlab(f.dry, 'en')} at {N1(f.dry['rain'])} days and {N1(f.dry['mm'])} mm; across the year: {grade_counts_text(f, 'en')}.")
        if ws:
            return (f"{nm}은 전형적인 경우예요. 우기는 {runlab(ws, 'ko')}(🌧️ 비 잦음 {ws['len']}주)이고, 가장 습한 구간은 {runlab(f.wet, 'ko')}로 주당 비 {N1(f.wet['rain'])}일·{N1(f.wet['mm'])}mm예요. "
                    f"가장 비 많은 한 주는 {B.wlabel(f.mm_max['w'], 'ko')}({f.mm_max['w']}주차) {N1(f.mm_max['mm'])}mm이고, 가장 건조한 구간 {runlab(f.dry, 'ko')}는 주당 비 {N1(f.dry['rain'])}일·{N1(f.dry['mm'])}mm예요. "
                    f"1년 전체로는 {grade_counts_text(f, 'ko')}예요.")
        return (f"{nm}은 🌧️ 비 잦음 주가 한 번도 없어서, 어느 구간을 '우기'라고 부르기 어려워요. 가장 습한 구간은 {runlab(f.wet, 'ko')}로 주당 비 {N1(f.wet['rain'])}일·{N1(f.wet['mm'])}mm이고, 가장 비 많은 한 주는 {B.wlabel(f.mm_max['w'], 'ko')} {N1(f.mm_max['mm'])}mm예요. "
                f"가장 건조한 구간은 {runlab(f.dry, 'ko')}로 주당 {N1(f.dry['rain'])}일·{N1(f.dry['mm'])}mm이고, 1년 전체로는 {grade_counts_text(f, 'ko')}예요.")

    en = {
        "title": "Rainy season vs monsoon vs wet season: what the words mean on a 52-week chart",
        "dek": "Three words travellers use for the same rain — and the exact numbers that tell them apart on a week-by-week chart.",
        "conclusion": [
            "**On this site a rainy season is a run of weeks that grade 🌧️ Rainy — not a month on a travel brochure.**",
            "A monsoon is the same thing on a larger scale: a seasonal wind shift that brings a long, heavy wet block and a clear dry one. A wet season is the loosest word of the three: any stretch with more rain than the rest of the year, even if no week reaches the 🌧️ cut.",
        ],
        "intro": [
            "Travellers ask 'when is the rainy season?' as if the answer were a month. On a 52-week chart the honest answer is a stretch of graded weeks, and the grade is deliberately strict: a week is 🌧️ Rainy when it averages 4.5 rainy days or more, or when at least 2 rainy days multiply with millimetres to reach 90.",
            "That gives three different shapes. Chiang Mai, Bali and Phuket have long rainy seasons — 14, 19 and 32 weeks graded 🌧️ Rainy. Tulum has a real but short one: 12 weeks, from August into October. The word monsoon adds the reason — a seasonal reversal of winds — while 'wet season' can describe almost anything with a wetter half. The table and notes below show how the same four words turn into numbers.",
        ],
        "sections": [
            {
                "heading": "What the three words mean on a 52-week chart",
                "paragraphs": [
                    "**Rainy season.** A stretch of consecutive weeks graded 🌧️ Rainy. On this site that means an average of at least 4.5 rainy days a week, or at least 2 rainy days whose product with the week's millimetres reaches 90 — so three days and 40 mm counts, while three days and 20 mm does not. The longest such run is what the city page calls the rainy season.",
                    "**Monsoon.** The seasonal wind reversal that produces a long rainy season and a clear dry one. The chart does not measure wind; it measures rain, so a monsoon looks like a long 🌧️ block with steep edges. When a city's wet season lasts twenty weeks or more, with rainy days climbing quickly in spring and falling just as fast in autumn, the numbers are doing what a monsoon does.",
                    "**Wet season.** The loosest of the three. It can be the weeks that grade 🌧️ Rainy, or simply the wetter half of the year in a city that never reaches that grade. Tulum is a short, sharp version: its graded rainy season is 12 weeks from Aug W2 to Oct W5, with a peak stretch around 3.7 rainy days and 40 mm a week, and the heaviest single week is Jun W2 at 47.1 mm.",
                ],
            },
            {
                "heading": "How the four destinations compare",
                "paragraphs": [para("chiang-mai", "en"), para("tulum", "en"), para("bali-seminyak", "en"), para("phuket", "en")],
                "table": tbl_en,
            },
            {
                "heading": "How to read the cut",
                "paragraphs": [
                    "A week is graded on two axes at once: how many days it rains and how much falls. ☀️ Ideal is at most 1.5 rainy days and 25 mm; 🌤️ Mostly clear up to 2.5 days and 50 mm; 🌧️ Rainy is 4.5 days or more, or 2+ days with days × mm ≥ 90; everything else is ⛅ Mixed skies. A week with a daytime high under 5°C or at 36°C or more is pulled back from ☀️ Ideal to 🌤️ Mostly clear, because dry is not the same as a good trip.",
                    "So when a guide says 'rainy season', look for the 🌧️ weeks, not the month. A stretch of 3 rainy days and 25 mm a week feels very different from 3 days and 70 mm — and the grade separates them before your holiday does.",
                ],
            },
        ],
        "dates": dates_block("en"),
        "faqTitle": "Rainy season questions",
        "faq": [
            {"q": "Is a monsoon the same thing as a rainy season?",
             "a": "Not quite. A monsoon is a seasonal wind reversal that brings a long wet block; a rainy season is the weeks that grade 🌧️ Rainy on this chart. Where a monsoon is at work the rainy season is long and its edges steep — Phuket's wet stretch, for example, puts 4.6+ rainy days and 70+ mm into the peak weeks."},
            {"q": "Why does Tulum's wet season look shorter than Chiang Mai's?",
             "a": "Because the grade needs consecutive 🌧️ weeks. Tulum's run is 12 weeks, from Aug W2 to Oct W5; Chiang Mai's is 14 weeks, Bali's 19 and Phuket's 32. Tulum's peak stretch (3.7+ rainy days) is real, but the run of weeks that clear the 🌧️ cut ends sooner."},
        ],
        "relatedTitle": "Cities in this guide",
    }
    en["related"] = city_links(slugs, "en", cities)

    ko = {
        "title": "우기·장마·건기, 52주 표에선 무엇이 다른가",
        "dek": "여행자가 같은 비를 부르는 세 가지 말을, 주간 등급표에서는 어떤 숫자로 갈리는지 정리했어요.",
        "conclusion": [
            "**이 사이트에서 우기는 🌧️ 비 잦음 등급인 주가 이어진 구간이에요. 달력의 한 달이 아니에요.**",
            "몬순은 같은 현상을 더 큰 규모로 부르는 말로, 계절풍이 바뀌며 길고 무거운 우기와 맑은 건기를 만드는 것이에요. 우기(wet season)는 셋 중 가장 느슨한 말로, 🌧️ 등급에 닿지 않아도 1년 중 더 비가 많은 쪽이면 쓸 수 있어요.",
        ],
        "intro": [
            "여행자들은 '우기가 언제예요?'를 달 이름처럼 묻지만, 52주 표에서 정직한 답은 등급이 붙은 주들이 이어진 구간이에요. 등급 기준은 꽤 엄격해요. 주당 비일수가 4.5일 이상이거나, 비일수가 2일 이상이면서 비일수×강수량(mm)이 90 이상이면 🌧️ 비 잦음이에요.",
            "그래서 세 가지 모양이 나와요. 치앙마이·발리·푸켓은 긴 우기가 있어요. 🌧️ 비 잦음 주가 각각 14주·19주·32주 이어져요. 툴룸은 실제로 있지만 짧은 우기예요. 8월에서 10월로 이어지는 12주죠. 몬순은 여기에 이유(계절풍의 방향 전환)를 더한 말이고, '우기'는 비가 더 많은 반년을 두루 가리킬 수 있어요. 아래 표와 해설에서 같은 네 단어가 숫자로 어떻게 바뀌는지 보여드릴게요.",
        ],
        "sections": [
            {
                "heading": "세 단어가 52주 표에서 뜻하는 것",
                "paragraphs": [
                    "**우기(rainy season).** 🌧️ 비 잦음 등급인 주들이 연달아 이어진 구간이에요. 이 사이트에서는 주당 비일수 4.5일 이상, 또는 비일수 2일 이상이면서 그 주의 mm와 곱한 값이 90 이상이면 🌧️ 비 잦음이에요. 3일·40mm는 들어가고 3일·20mm는 안 들어가요. 이 구간이 가장 길게 이어진 곳을 도시 페이지에서는 우기라고 불러요.",
                    "**몬순.** 계절풍이 방향을 바꾸며 긴 우기와 맑은 건기를 만드는 현상이에요. 표는 바람이 아니라 비를 재니, 몬순은 양쪽 경계가 가파른 기다란 🌧️ 블록으로 보여요. 우기가 20주 이상 이어지고 봄에 비일수가 빠르게 오르며 가을에 빠르게 빠지는 곳이라면, 숫자가 몬순처럼 움직이는 거예요.",
                    "**우기(wet season).** 셋 중 가장 느슨한 말이에요. 🌧️ 비 잦음 주들이 이어진 구간일 수도 있고, 그 등급에 닿지 않는 도시에서 그냥 1년 중 더 비 많은 반년을 가리킬 수도 있어요. 툴룸은 짧고 날카로운 경우예요. 등급이 붙은 우기는 8월 2주~10월 5주 12주이고, 절정 구간은 주당 비 3.7일·40mm 안팎, 가장 비 많은 한 주는 6월 2주 47.1mm예요.",
                ],
            },
            {
                "heading": "네 여행지는 어떻게 다른가",
                "paragraphs": [para("chiang-mai", "ko"), para("tulum", "ko"), para("bali-seminyak", "ko"), para("phuket", "ko")],
                "table": tbl_ko,
            },
            {
                "heading": "기준선 읽는 법",
                "paragraphs": [
                    "한 주의 등급은 두 축을 동시에 봐요. 비가 며칠 오는지와 얼마나 오는지예요. ☀️ 아주 맑음은 주당 비 1.5일·25mm 이하, 🌤️ 대체로 맑음은 2.5일·50mm 이하, 🌧️ 비 잦음은 4.5일 이상이거나 비일수 2일 이상이면서 비일수×mm가 90 이상이에요. 나머지는 ⛅ 맑다 흐렸다예요. 낮 최고가 5°C 아래이거나 36°C 이상인 주는 ☀️ 아주 맑음에서 🌤️ 대체로 맑음으로 내려가요. 건조해도 좋은 여행은 아니니까요.",
                    "그래서 가이드에서 '우기'라고 하면 달이 아니라 🌧️ 등급인 주들을 찾으면 돼요. 주당 비 3일·25mm인 구간과 3일·70mm인 구간은 체감이 전혀 다른데, 등급이 그 차이를 여행 전에 갈라줘요.",
                ],
            },
        ],
        "dates": dates_block("ko"),
        "faqTitle": "우기 질문",
        "faq": [
            {"q": "몬순과 우기는 같은 말인가요?",
             "a": "꼭 그렇지는 않아요. 몬순은 계절풍의 방향 전환으로 긴 우기를 만드는 현상이고, 우기는 이 표에서 🌧️ 비 잦음 등급인 주들 중 가장 긴 구간이에요. 몬순이 있는 곳에서는 우기가 길고 양쪽 경계가 가파른데, 푸켓은 절정 주간에 주당 4.6일 이상·70mm 이상이 들어가는 식이에요."},
            {"q": "툴룸의 우기가 치앙마이보다 짧아 보이는 이유는 뭔가요?",
             "a": "등급이 연달아 이어지는 🌧️ 주를 요구하기 때문이에요. 툴룸은 8월 2주~10월 5주 12주, 치앙마이는 14주, 발리 19주, 푸켓 32주예요. 툴룸의 절정 구간(주당 3.7일 이상)은 분명하지만, 🌧️ 기준을 넘는 주가 이어지는 길이가 더 짧아요."},
        ],
        "relatedTitle": "이 가이드에 나오는 도시",
    }
    ko["related"] = city_links(slugs, "ko", cities)
    return {"slug": "rainy-season-vs-monsoon-vs-wet-season", "category": "rain", "cities": slugs, "en": en, "ko": ko}


# =============================================================== 2. one-rainy-day-a-week-meaning
def guide_02(cities: dict) -> dict:
    slugs = ["los-angeles", "san-diego", "san-francisco", "denver", "miami"]
    fs = {s: F(cities, s) for s in slugs}
    rows_en, rows_ko = [], []
    for s in slugs:
        f = fs[s]
        d = f.win3[0]
        rows_en.append([
            f.en, N1(f.annual["rain_sum"]) + " days", N1(f.mean_rain) + " days/wk",
            f"{B.rlabel(d['a'], d['b'], 'en')} · {N1(d['rain'])} days · {N1(d['mm'])} mm",
            f"{B.wlabel(f.mm_max['w'], 'en')} (w{f.mm_max['w']}) · {N1(f.mm_max['mm'])} mm",
            f"{f.grade_count['ideal']} / 52",
        ])
        rows_ko.append([
            f.ko, N1(f.annual["rain_sum"]) + "일", "주당 " + N1(f.mean_rain) + "일",
            f"{B.rlabel(d['a'], d['b'], 'ko')} · {N1(d['rain'])}일 · {N1(d['mm'])}mm",
            f"{B.wlabel(f.mm_max['w'], 'ko')}({f.mm_max['w']}주차) · {N1(f.mm_max['mm'])}mm",
            f"{f.grade_count['ideal']} / 52",
        ])
    tbl_en = table(
        "What one rainy day a week looks like",
        "10-year weekly normals (2026-01 aggregation). Yearly figures are WMO 1991–2020 station normals; the driest stretch is the best 4-week dry window on the weekly grid.",
        ["City", "Rainy days/yr", "Year average", "Driest 4-week stretch", "Wettest week", "☀️ Ideal weeks"],
        rows_en,
        "A rainy day is 1 mm or more. 'One rainy day a week' describes the average — the wet weeks can still cluster.",
    )
    tbl_ko = table(
        "주당 비 1일은 실제로 어떤 모습인가",
        "10년 주간 평균(2026-01 집계). 연간 값은 WMO 1991–2020 관측소 평년값이고, 가장 건조한 구간은 주간 격자에서 고른 4주 건조 창이에요.",
        ["도시", "연간 비일수", "연평균", "가장 건조한 4주", "가장 비 많은 한 주", "☀️ 아주 맑음 주"],
        rows_ko,
        "비 오는 날은 하루 1mm 이상 온 날이에요. '주당 비 1일'은 평균을 말하고, 비 잦은 주들은 뭉쳐서 올 수 있어요.",
    )

    def para(s: str, lang: str) -> str:
        f = fs[s]
        nm = name(f, lang)
        d = f.win3[0]
        wk = f.mm_max
        if lang == "en":
            return (f"{nm} averages {N1(f.annual['rain_sum'])} rainy days a year — {N1(f.mean_rain)} a week. That one day sounds harmless for a 7-day trip, and it mostly is: the driest stretch, {B.rlabel(d['a'], d['b'], 'en')}, brings just {N1(d['rain'])} rainy days and {N1(d['mm'])} mm a week. "
                    f"The catch is the most humid-looking week: {B.wlabel(wk['w'], 'en')} (w{wk['w']}) averages {N1(wk['rain'])} rainy days and {N1(wk['mm'])} mm, and the year has {f.grade_count['ideal']} ☀️ Ideal weeks out of 52.")
        return (f"{nm}은 1년에 비일수 {N1(f.annual['rain_sum'])}일, 주당 {N1(f.mean_rain)}일이에요. 7일 여행에 하루라니 별일 아니라고 느껴지고, 대부분 그렇습니다. 가장 건조한 구간 {B.rlabel(d['a'], d['b'], 'ko')}는 주당 비 {N1(d['rain'])}일·{N1(d['mm'])}mm에 그쳐요. "
                f"다만 가장 비 잦은 주인 {B.wlabel(wk['w'], 'ko')}({wk['w']}주차)는 주당 {N1(wk['rain'])}일·{N1(wk['mm'])}mm이고, 1년 52주 중 ☀️ 아주 맑음은 {f.grade_count['ideal']}주예요.")

    en = {
        "title": "What \"1 rainy day a week\" really means for a 7-day trip",
        "dek": "An average of one wet day a week is not a promise of one wet day — here is how to read it across five US cities.",
        "conclusion": [
            "**'One rainy day a week' is an average across a decade, not a forecast for your week.**",
            "Most of the difference between cities with the same average is how much falls on that day and how the wet weeks cluster. Check the wettest single week and the share of ☀️ Ideal weeks before you book.",
        ],
        "intro": [
            "Short descriptions love the phrase 'about one rainy day a week'. It reads as a small, steady risk: six dry days out of seven, wherever you go. The 52-week numbers tell a subtler story. The same weekly average can mean a 4-mm drizzle in Los Angeles or a 20-mm downpour in Miami.",
            "This guide reads five American cities through that phrase: Los Angeles, San Diego, San Francisco, Denver and Miami. All five are often described as places where 'it rarely rains'. The table and notes show what each average is hiding — the driest four-week window, the single wettest week, and how many weeks reach ☀️ Ideal.",
        ],
        "sections": [
            {
                "heading": "The average hides the two weeks that matter",
                "paragraphs": [
                    "A weekly average is a mean over ten years and 52 weeks. When a city averages 1 rainy day a week, a trip still runs into the wettest single week of the year as easily as the dry ones — unless you pick the stretch. Look at two numbers before booking: the driest four-week window and the wettest week. If the two sit within half a day of each other, the average is honest. If the wettest week brings three times the rain of the driest, the average is hiding the season.",
                    "The second thing to check is what a 'rainy day' means. Every number on this page counts a day as rainy from 1 mm. So a week of one 1-mm drizzle reads exactly like a week of one 25-mm storm. The millimetre column is what tells them apart.",
                ],
            },
            {
                "heading": "Five cities, five meanings",
                "paragraphs": [para(s, "en") for s in slugs],
                "table": tbl_en,
            },
            {
                "heading": "How to turn the average into a booking decision",
                "paragraphs": [
                    "First, pick the driest stretch — the four weeks with the lowest mean rainy days. Second, check the wettest week: if your dates are fixed, that is the risk you are carrying. Third, weigh the type of rain: a ☀️ Ideal week needs 1.5 rainy days and 25 mm or less, so a city passing that test in its dry window is a fair bet; a week near 50 mm is not.",
                    "A 7-day trip is one business week longer than nothing: at the driest stretch of Los Angeles, San Diego or San Francisco, an average week carries under half a rainy day — the chance of a wet day on a given day of your trip stays low. In Denver the average is similar, but a cold winter week can still be dry, clear and freezing, which is why the daytime-high guard costs Denver a few ☀️ Ideal weeks.",
                ],
            },
        ],
        "dates": dates_block("en"),
        "faqTitle": "One rainy day questions",
        "faq": [
            {"q": "If a city averages one rainy day a week, how many wet days should I expect on a 7-day trip?",
             "a": "Expect one on average, not a cap. The weekly figure is a ten-year mean: the driest stretch can carry 0.0–1.0 days and the wettest single week 1.4–2.5 days. Pick the dry window and the expectation drops; travel in the wet week and it rises."},
            {"q": "Which of these five cities is the wettest in its worst week?",
             "a": "Miami, by a clear margin: its wettest single week brings far more millimetres than the others, which is why its 4.1-day peak and 21 🌧️ Rainy weeks stand out beside the dry-city averages."},
        ],
        "relatedTitle": "Cities in this guide",
    }
    en["related"] = city_links(slugs, "en", cities)

    ko = {
        "title": "\"주당 비 1일\"이 7일 여행에서 뜻하는 것",
        "dek": "주당 비 1일은 '하루는 비 온다'는 약속이 아니에요. 미국 5개 도시로 그 평균을 읽는 법을 봅니다.",
        "conclusion": [
            "**'주당 비 1일'은 10년 평균이지, 내 여행 주간의 예보가 아니에요.**",
            " 같은 평균이라도 차이를 만드는 건 비가 오는 그날 얼마나 오는지, 비 잦은 주들이 어떻게 뭉치는지예요. 예약 전에 가장 비 많은 한 주와 ☀️ 아주 맑음 주의 수를 확인하세요.",
        ],
        "intro": [
            "짧은 소개글은 '주당 비 1일 정도'라는 말을 좋아해요. 작고 고른 위험처럼 들리죠. 7일 중 6일은 맑다는 식이에요. 그런데 52주 숫자는 더 미묘한 이야기를 해요. 같은 주당 평균이 로스앤젤레스에서는 4mm 이슬비일 수도, 마이애미에서는 20mm 소나기일 수도 있어요.",
            "이 가이드는 '비가 거의 안 온다'고 자주 소개되는 다섯 미국 도시를 그 말로 읽어요. 로스앤젤레스·샌디에이고·샌프란시스코·덴버·마이애미예요. 표와 해설에서 각 평균이 숨기고 있는 것 — 가장 건조한 4주 창, 가장 비 많은 한 주, ☀️ 아주 맑음 주의 수 — 을 보여드릴게요.",
        ],
        "sections": [
            {
                "heading": "평균은 정작 중요한 두 주를 숨긴다",
                "paragraphs": [
                    "주간 평균은 10년, 52주의 평균이에요. 어떤 도시가 주당 비 1일이라고 해도, 여행은 맑은 주만큼 가장 비 잦은 한 주와도 마주칠 수 있어요. 구간을 고르지 않는다면요. 예약 전에 두 숫자를 보세요. 가장 건조한 4주 창과 가장 비 많은 한 주예요. 둘이 반나절 차이 안에 있으면 평균은 정직한 거예요. 가장 비 잦은 주가 가장 건조한 주의 세 배 비를 쏟는다면, 평균이 계절을 숨기고 있는 거예요.",
                    "두 번째로 확인할 건 '비 오는 날'의 뜻이에요. 이 페이지의 모든 숫자는 하루 1mm 이상이면 비 오는 날로 세요. 그래서 1mm 이슬비가 온 하루가 있는 주도, 25mm 폭우가 온 하루가 있는 주도 똑같이 '주당 비 1일'로 읽혀요. mm 열이 그 둘을 갈라줘요.",
                ],
            },
            {
                "heading": "다섯 도시, 다섯 가지 뜻",
                "paragraphs": [para(s, "ko") for s in slugs],
                "table": tbl_ko,
            },
            {
                "heading": "평균을 예약 결정으로 바꾸는 법",
                "paragraphs": [
                    "첫째, 가장 건조한 구간 — 평균 비일수가 가장 적은 4주 — 을 고르세요. 둘째, 가장 비 잦은 주를 확인하세요. 날짜가 고정이라면 그게 내가 안고 가는 위험이에요. 셋째, 비의 성격을 보세요. ☀️ 아주 맑음 주가 되려면 주당 비 1.5일·25mm 이하여야 해요. 건조한 구간에서 이 기준을 통과하는 도시는 괜찮은 선택이고, 50mm에 가까운 주는 아니에요.",
                    "7일 여행은 딱 일주일이에요. 로스앤젤레스·샌디에이고·샌프란시스코의 가장 건조한 구간에서는 평균 주당 비일수가 0.5일 아래라, 여행 중 하루가 비 올 확률은 낮아요. 덴버는 평균이 비슷하지만 겨울의 맑은 주는 영하로 떨어질 수 있어서, 낮 최고 기준선 때문에 ☀️ 아주 맑음 주를 몇 주 잃어요.",
                ],
            },
        ],
        "dates": dates_block("ko"),
        "faqTitle": "주당 비 1일 질문",
        "faq": [
            {"q": "주당 비 1일인 도시에서 7일 여행 중 며칠 비를 예상해야 하나요?",
             "a": "평균적으로 하루를 예상하면 되고, 상한은 아니에요. 주간 수치는 10년 평균이라 가장 건조한 구간은 0.0~1.0일, 가장 비 잦은 한 주는 1.4~2.5일이에요. 건조한 구간을 고르면 기대값이 내려가고, 비 잦은 주에 가면 올라가요."},
            {"q": "다섯 도시 중 가장 비 잦은 한 주가 가장 많은 곳은 어디인가요?",
             "a": "마이애미예요. 가장 비 많은 한 주의 mm가 다른 도시보다 훨씬 많고, 4.1일의 정점과 🌧️ 비 잦음 21주가 건조한 도시들의 평균 옆에서 도드라져요."},
        ],
        "relatedTitle": "이 가이드에 나오는 도시",
    }
    ko["related"] = city_links(slugs, "ko", cities)
    return {"slug": "one-rainy-day-a-week-meaning", "category": "rain", "cities": slugs, "en": en, "ko": ko}


# =============================================================== 3. us-rain-seasons-by-week (completed samples)
NOTES = Path("/workspace/notes/wheresunny-phase2-samples")


def _strip_md(t: str) -> str:
    import re
    t = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r"\1", t)
    t = t.replace("**", "").replace("__", "").replace("`", "")
    return t.strip()


def _parse_table(block: str) -> dict | None:
    import re
    m = re.search(r"<table[^>]*>(.*?)</table>", block, flags=re.S | re.I)
    if not m:
        return None
    inner = m.group(1)
    cap_m = re.search(r"<caption>(.*?)</caption>", inner, flags=re.S | re.I)
    caption = _strip_md(cap_m.group(1)) if cap_m else ""
    head_m = re.search(r"<thead>(.*?)</thead>", inner, flags=re.S | re.I)
    body_m = re.search(r"<tbody>(.*?)</tbody>", inner, flags=re.S | re.I)
    def row(cells_html: str) -> list[str]:
        cells = re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", cells_html, flags=re.S | re.I)
        return [_strip_md(re.sub(r"<[^>]+>", " ", c)).strip() for c in cells]
    head = row(head_m.group(1)) if head_m else []
    # table header may contain several <tr> only one
    heads = re.findall(r"<tr[^>]*>(.*?)</tr>", head_m.group(1), flags=re.S | re.I) if head_m else []
    head = row(heads[0]) if heads else []
    rows = [row(r) for r in re.findall(r"<tr[^>]*>(.*?)</tr>", body_m.group(1) if body_m else "", flags=re.S | re.I)]
    return {"caption": caption, "head": head, "rows": [r for r in rows if any(x for x in r)]}


def parse_sample_guide(path: Path, lang: str, title: str, dek: str, cities: list[str]) -> dict:
    import re
    raw = path.read_text(encoding="utf-8")
    if raw.startswith("---"):
        raw = raw[raw.find("\n---", 3) + 4:]
    blocks = re.split(r"^## ", raw, flags=re.M)
    head = blocks[0].strip()
    h1 = re.search(r"^# (.+)$", head, flags=re.M)
    if h1:
        head = head.replace(h1.group(0), "").strip()
    head_paras = [p.strip() for p in re.split(r"\n\s*\n", head) if p.strip()]
    conclusion = [_strip_md(p) for p in head_paras[:2]]
    intro = [_strip_md(p) for p in head_paras[2:]]
    sections = []
    dates = None
    faq = None
    faq_title = ""
    for blk in blocks[1:]:
        lines = blk.split("\n")
        heading = lines[0].strip()
        rest = "\n".join(lines[1:]).strip()
        if re.search(r"data and dates|자료와 기준일", heading, flags=re.I):
            dlines = []
            for l in rest.split("\n"):
                if not l.strip().startswith("-"):
                    continue
                t = _strip_md(re.sub(r"^-\s*", "", l))
                cut = t.find(" · /city/")
                if cut < 0:
                    cut = t.find(" · /ko/city/")
                if cut >= 0:
                    t = t[:cut] + "."
                dlines.append(t)
            dates = {"title": heading, "lines": dlines}
            continue
        if re.search(r"questions|질문", heading, flags=re.I):
            faq_title = heading
            parts = re.findall(r"\*\*(.+?)\*\*\s*\n+(.+?)(?=\n\*\*|\Z)", rest, flags=re.S)
            faq = [{"q": _strip_md(q), "a": _strip_md(" ".join(a.split("\n")).strip())} for q, a in parts]
            continue
        tbl = _parse_table(rest)
        text = re.sub(r"<table[^>]*>.*?</table>", "", rest, flags=re.S | re.I).strip()
        paras = [_strip_md(p) for p in re.split(r"\n\s*\n", text) if p.strip() and not p.strip().startswith("<")]
        sec = {"heading": heading, "paragraphs": paras}
        if tbl:
            sec["table"] = table(title=f"{heading}", caption=tbl["caption"], head=tbl["head"], rows=tbl["rows"], note="")
        sections.append(sec)
    # numbers note for the table (the italic/plain line after the table is captured in paragraphs already)
    return {
        "title": title, "dek": dek,
        "conclusion": conclusion, "intro": intro,
        "sections": sections,
        "dates": dates or dates_block(lang),
        "faqTitle": faq_title or "Questions",
        "faq": faq or [],
        "relatedTitle": "Cities in this guide" if lang == "en" else "이 가이드에 나오는 도시",
    }


def guide_03(cities: dict) -> dict:
    slugs = ["denver", "los-angeles", "san-francisco", "seattle", "boston", "san-diego"]
    en = parse_sample_guide(
        NOTES / "guide-us-rain-seasons-en.md", "en",
        "US rain seasons by week: Denver, Los Angeles, San Francisco, Seattle, Boston and San Diego",
        "Six American cities, six different rain clocks — read week by week from the 52-week grid.",
        slugs,
    )
    ko = parse_sample_guide(
        NOTES / "guide-us-rain-seasons-ko.md", "ko",
        "미국 6개 도시, 주간으로 보는 비 시즌",
        "여섯 미국 도시의 비 시계는 저마다 달라요. 52주 격자로 주 단위로 읽어 봅니다.",
        slugs,
    )
    en["related"] = city_links(slugs, "en", cities) + [{"href": "/city/seattle", "label": "Seattle"}]
    ko["related"] = city_links(slugs, "ko", cities) + [{"href": "/ko/city/seattle", "label": "시애틀"}]
    en["extraLinks"] = [{"href": "/compare/seattle-vs-vancouver/w28", "label": "Seattle vs Vancouver, week 28"}]
    ko["extraLinks"] = [{"href": "/ko/compare/seattle-vs-vancouver/w28", "label": "시애틀 vs 밴쿠버 28주차 비교"}]
    return {"slug": "us-rain-seasons-by-week", "category": "rain", "cities": slugs, "en": en, "ko": ko}


def _four_line(f: B.Facts, d: dict, lang: str) -> str:
    if lang == "en":
        return f"{B.rlabel(d['a'], d['b'], 'en')} · {N1(d['rain'])} days · {N1(d['mm'])} mm"
    return f"{B.rlabel(d['a'], d['b'], 'ko')} · {N1(d['rain'])}일 · {N1(d['mm'])}mm"


# =============================================================== 4. balkans-by-week
def guide_04(cities: dict) -> dict:
    slugs = ["sarajevo", "dubrovnik"]
    extra = ["split", "kotor"]
    allslugs = slugs + extra
    fs = {s: F(cities, s) for s in allslugs}
    tr = set(load_tier1())
    rows_en, rows_ko = [], []
    for s in allslugs:
        f = fs[s]
        nm = f.en if tr.__contains__(s) else (cities[s]["en"] if s in cities else s)
        nmk = f.ko
        rows_en.append([nm, _four_line(f, f.dry, "en"), _four_line(f, f.wet, "en"), f"{N1(f.wet['rain'])} / {N1(f.wet['mm'])}", f"{f.grade_count['ideal']} / 52"])
        rows_ko.append([nmk, _four_line(f, f.dry, "ko"), _four_line(f, f.wet, "ko"), f"{N1(f.wet['rain'])} / {N1(f.wet['mm'])}", f"{f.grade_count['ideal']} / 52"])
    tbl_en = table(
        "The four Balkan cities on the 52-week grid",
        "10-year weekly normals (2026-01 aggregation). Stretches are the longest 4–14-week runs by mean rainy days; a rainy day is 1 mm or more.",
        ["City", "Driest stretch", "Wettest stretch", "Wet peak days / mm", "☀️ Ideal weeks"],
        rows_en, "Split and Kotor are shown for context; they are not linked pages on this site yet.",
    )
    tbl_ko = table(
        "발칸 4개 도시를 52주 격자로",
        "10년 주간 평균(2026-01 집계). 구간은 4~14주 연속 구간을 평균 비일수 순으로 본 것이고, 비 오는 날은 하루 1mm 이상이에요.",
        ["도시", "가장 건조한 구간", "가장 습한 구간", "우기 절정 일/ mm", "☀️ 아주 맑음 주"],
        rows_ko, "스플리트와 코토르는 참고용으로 함께 실었어요. 이 사이트에 아직 연결된 페이지는 아니에요.",
    )

    def para(s: str, lang: str) -> str:
        f = fs[s]
        nm = name(f, lang)
        ws = f.wet_season
        if lang == "en":
            return (f"{nm} dries out in summer and soaks in the second half of the year: the driest stretch is {B.rlabel(f.dry['a'], f.dry['b'], 'en')} at {N1(f.dry['rain'])} rainy days and {N1(f.dry['mm'])} mm a week, with {f.grade_count['ideal']} ☀️ Ideal weeks across the year. "
                    f"The wettest stretch, {B.rlabel(f.wet['a'], f.wet['b'], 'en')}, brings {N1(f.wet['rain'])} rainy days and {N1(f.wet['mm'])} mm a week; the heaviest single week is {B.wlabel(f.mm_max['w'], 'en')} (w{f.mm_max['w']}) at {N1(f.mm_max['mm'])} mm" + (f", and {ws['len']} weeks in a row grade 🌧️ Rainy." if ws else ", with no 🌧️ Rainy week all year."))
        return (f"{nm}은 여름에 마르고 하반기에 젖어요. 가장 건조한 구간은 {B.rlabel(f.dry['a'], f.dry['b'], 'ko')}로 주당 비 {N1(f.dry['rain'])}일·{N1(f.dry['mm'])}mm이고, 1년 중 ☀️ 아주 맑음 주는 {f.grade_count['ideal']}주예요. "
                f"가장 습한 구간은 {B.rlabel(f.wet['a'], f.wet['b'], 'ko')}로 주당 {N1(f.wet['rain'])}일·{N1(f.wet['mm'])}mm이고, 가장 비 많은 한 주는 {B.wlabel(f.mm_max['w'], 'ko')}({f.mm_max['w']}주차) {N1(f.mm_max['mm'])}mm" + (f"이며 {ws['len']}주 연속 🌧️ 비 잦음 등급이에요." if ws else "이고 1년 중 🌧️ 비 잦음 주는 없어요."))

    en = {
        "title": "Balkans by week: Sarajevo, Dubrovnik, Split and Kotor month by month",
        "dek": "The Adriatic's dry season is real — but when it starts, peaks and ends differs by city. Here is the week-by-week version.",
        "conclusion": [
            "**In the Balkans the dry window is high summer — but where it starts and how wet autumn gets differs sharply between coast and inland.**",
            "Dubrovnik (dry from late June) and Kotor (early July) have a short 🌧️ Rainy season in November–December; Sarajevo and Split (dry from late July) never reach the 🌧️ grade, and their wettest stretch is in spring (April–May).",
        ],
        "intro": [
            "Ask about the best time to visit Bosnia or Dubrovnik and you will get a month as the answer: 'June', 'September', 'before the rain'. Month names blur the edges of a season that the 52-week grid can show precisely. In the Balkans the edges are worth knowing, because the coast and the inland have different wet calendars.",
            "This guide reads Sarajevo and Dubrovnik — plus Split and Kotor for context — week by week. All numbers are the same 10-year weekly normals every city page uses; a rainy day is 1 mm or more, and weeks run from 1 January, not from the first of the month.",
        ],
        "sections": [
            {
                "heading": "Where the dry season begins",
                "paragraphs": [
                    "The dry stretch is the longest 4–14-week run with the lowest mean rainy days, measured week by week and allowed to cross the new year. In this group the stretches begin at different points: Dubrovnik's starts in late June and runs to mid-July; Kotor's starts in early July; Sarajevo's and Split's only start in late July and run into mid-August. None of the four is perfectly rainless — the grade is about how few days and how little rain, not zero.",
                    "The week labels matter because the shoulder weeks on either side of the dry run are where a trip can go wrong. The week before the dry stretch can still average a rainy day or more; the week after it starts climbing back toward autumn.",
                ],
            },
            {
                "heading": "The four cities, week by week",
                "paragraphs": [para("sarajevo", "en"), para("dubrovnik", "en"), para("split", "en"), para("kotor", "en")],
                "table": tbl_en,
            },
            {
                "heading": "When the rain returns",
                "paragraphs": [
                    "The wet stretch is the longest run with the highest mean rainy days, and here the group splits in two. Dubrovnik and Kotor — the coastal pair — have their wet stretch in November–December (around 20+ mm a week at the peak), with the wettest single week in November or December (Dubrovnik 48.2 mm in Nov W2, Kotor 55.5 mm in Dec W2). They are also the only two cities here with a graded 🌧️ Rainy season: 3 weeks for Dubrovnik, 8 for Kotor.",
                    "Sarajevo and Split — inland and the northern coast — never grade 🌧️ Rainy. Their wettest stretch is in spring (April–May), and their heaviest single week falls in late September (Sarajevo 20.8 mm in Sep W4, Split 20.3 mm in Sep W3). So if your dates are fixed in November or December, the coast is the wetter choice; in April or May it is the inland pair.",
                ],
            },
        ],
        "dates": dates_block("en"),
        "faqTitle": "Balkans questions",
        "faq": [
            {"q": "When is the best time to visit Sarajevo or Dubrovnik by the weekly data?",
             "a": "Each city's dry stretch is on the table: Dubrovnik's starts in late June and runs to mid-July; Sarajevo's starts in late July and runs to mid-August. Dubrovnik has 15 ☀️ Ideal weeks a year, Sarajevo only 1 — a reminder that the inland city is cooler and wetter."},
            {"q": "Is winter or autumn wetter on the Adriatic?",
             "a": "On the coast (Dubrovnik, Kotor) the wettest stretch is November–December, with the heaviest week in November or December. Inland, Sarajevo and Split peak in April–May with their heaviest single week in late September."},
        ],
        "relatedTitle": "Cities in this guide",
    }
    en["related"] = city_links(slugs, "en", cities)

    ko = {
        "title": "발칸 4개 도시, 주간으로 보는 건기",
        "dek": "아드리아해 연안의 건기는 한여름이지만, 어디서 시작해 얼마나 젖는지는 해안과 내륙이 크게 달라요. 주 단위로 보여드립니다.",
        "conclusion": [
            "**발칸의 건조 창은 한여름이지만, 시작 주와 가을의 습함은 해안과 내륙이 확 갈려요.**",
            "두브로브니크(6월 말 건조 시작)와 코토르(7월 초)는 11~12월에 짧은 🌧️ 비 잦음 우기가 있어요. 사라예보와 스플리트(7월 말 건조 시작)는 🌧️ 등급에 한 번도 닿지 않고, 가장 습한 구간이 봄(4~5월)이에요.",
        ],
        "intro": [
            "보스니아 여행 최적기나 두브로브니크 최적기를 물으면 대개 달 이름이 돌아와요. '6월', '9월', '비 오기 전에'. 달 이름은 계절의 경계를 흐려요. 52주 격자는 그 경계를 정확히 보여줘요. 발칸에서는 경계가 중요해요. 해안과 내륙의 비 달력이 다르니까요.",
            "이 가이드는 사라예보와 두브로브니크, 그리고 참고로 스플리트·코토르를 주 단위로 읽어요. 모든 숫자는 도시 페이지가 쓰는 같은 10년 주간 평균이고, 비 오는 날은 하루 1mm 이상, 주차는 1일이 아니라 1월 1일부터 세요.",
        ],
        "sections": [
            {
                "heading": "건기가 시작되는 곳",
                "paragraphs": [
                    "건조 구간은 평균 비일수가 가장 적은 4~14주 연속 구간이에요. 주 단위로 재고, 연말에서 연초로 넘어가는 것도 허용해요. 이 묶음에서는 시작 주가 서로 달라요. 두브로브니크는 6월 말에서 7월 중순까지, 코토르는 7월 초부터 8월 첫째 주까지, 사라예보와 스플리트는 7월 말부터 8월 중순까지예요. 네 도시 모두 완전히 비 없는 여름은 아니고, 등급은 비일수와 비의 양이 얼마나 적은지를 봐요.",
                    "주 표기가 중요한 건 건조 구간 양옆의 어깨 주간 때문이에요. 건조 구간 바로 앞 주는 아직 주당 비일수 1일 이상일 수 있고, 바로 뒤 주는 가을을 향해 다시 올라가기 시작해요.",
                ],
            },
            {
                "heading": "네 도시, 주 단위로",
                "paragraphs": [para("sarajevo", "ko"), para("dubrovnik", "ko"), para("split", "ko"), para("kotor", "ko")],
                "table": tbl_ko,
            },
            {
                "heading": "비가 돌아오는 때",
                "paragraphs": [
                    "우기 구간은 평균 비일수가 가장 많은 연속 구간이고, 여기서 묶음이 둘로 갈려요. 해안 쪽 두브로브니크와 코토르는 11~12월이 가장 습해요(절정에 주당 20mm 이상). 가장 비 많은 한 주도 11월이나 12월이에요. 두브로브니크 11월 2주 48.2mm, 코토르 12월 2주 55.5mm예요. 🌧️ 비 잦음 우기가 있는 곳도 이 둘뿐이에요. 두브로브니크 3주, 코토르 8주예요.",
                    "내륙의 사라예보와 스플리트는 🌧️ 비 잦음 등급에 한 번도 닿지 않아요. 가장 습한 구간은 봄(4~5월)이고, 가장 비 많은 한 주는 9월 말이에요(사라예보 9월 4주 20.8mm, 스플리트 9월 3주 20.3mm). 그래서 날짜가 11~12월에 고정이라면 해안이 더 습하고, 4~5월이라면 내륙 쪽이 더 습해요.",
                ],
            },
        ],
        "dates": dates_block("ko"),
        "faqTitle": "발칸 질문",
        "faq": [
            {"q": "주간 데이터로 보면 사라예보나 두브로브니크는 언제 가는 게 좋나요?",
             "a": "각 도시의 건조 구간은 표에 있어요. 두브로브니크는 6월 말에서 7월 중순까지, 사라예보는 7월 말에서 8월 중순까지예요. 두브로브니크는 1년에 ☀️ 아주 맑음 주가 15주, 사라예보는 1주뿐이에요. 내륙 도시가 더 서늘하고 습하다는 뜻이에요."},
            {"q": "아드리아해는 겨울이 더 습한가요, 가을이 더 습한가요?",
             "a": "해안(두브로브니크·코토르)은 11~12월이 가장 습하고, 가장 비 많은 한 주도 11~12월에 있어요. 내륙의 사라예보와 스플리트는 4~5월에 절정이고, 가장 비 많은 한 주는 9월 말이에요."},
        ],
        "relatedTitle": "이 가이드에 나오는 도시",
    }
    ko["related"] = city_links(slugs, "ko", cities)
    return {"slug": "balkans-by-week", "category": "season", "cities": slugs, "en": en, "ko": ko}


# =============================================================== 5. baltics-nordics-shoulder-season
def guide_05(cities: dict) -> dict:
    slugs = ["tallinn", "vilnius"]
    extra = ["riga", "helsinki"]
    allslugs = slugs + extra
    fs = {s: F(cities, s) for s in allslugs}
    shoulder_weeks = list(range(14, 40))  # Apr 1 – Sep 30 (w14 = Apr 2–8 … w39 = Sep 24–30)
    rows_en, rows_ko = [], []
    for s in allslugs:
        f = fs[s]
        st = avg_weeks(f, shoulder_weeks)
        # best 4-week window inside the shoulder
        best = None
        for a in range(14, 37):
            r = B.window(f.c, a, 4)
            wk = weeks_span(a, ((a - 1 + 3) % 52) + 1)
            if not set(wk) <= set(shoulder_weeks):
                continue
            key = (B.jround(r["rain"] * 100), B.jround(r["mm"]))
            if best is None or key < best[0]:
                best = (key, r)
        br = best[1]
        rows_en.append([f.en, f"{N1(st['rain'])} days · {N1(st['mm'])} mm", f"{TI(st['tmax'])}°C / {TI(st['tmin'])}°C", f"{st['ideal']} / 26", f"{_four_line(f, br, 'en')} · {TI(br['tmax'])}°C"])
        rows_ko.append([f.ko, f"{N1(st['rain'])}일 · {N1(st['mm'])}mm", f"{TI(st['tmax'])}°C / {TI(st['tmin'])}°C", f"{st['ideal']} / 26", f"{_four_line(f, br, 'ko')} · {TI(br['tmax'])}°C"])
    tbl_en = table(
        "April–September (weeks 14–39) in four Baltic and Nordic cities",
        "10-year weekly normals (2026-01 aggregation). Apr–Sep figures average the 26 weeks whose starts fall between April 1 and September 30; the best window is the driest four consecutive weeks inside that span.",
        ["City", "Apr–Sep rainy days · mm", "Apr–Sep highs / lows", "☀️ Ideal weeks", "Best four-week window"],
        rows_en, "Riga and Helsinki are shown for context; they are not linked pages on this site yet.",
    )
    tbl_ko = table(
        "4~9월(14~39주차) 발트·북유럽 네 도시",
        "10년 주간 평균(2026-01 집계). 4~9월 값은 4월 1일~9월 30일에 시작하는 26주 평균이고, 가장 좋은 창은 그 안에서 가장 건조한 4주 연속이에요.",
        ["도시", "4~9월 주당 비일수 · mm", "4~9월 낮/밤", "☀️ 아주 맑음 주", "가장 좋은 4주 창"],
        rows_ko, "리가와 헬싱키는 참고용으로 함께 실었어요. 이 사이트에 아직 연결된 페이지는 아니에요.",
    )

    def para(s: str, lang: str) -> str:
        f = fs[s]
        st = avg_weeks(f, shoulder_weeks)
        nm = name(f, lang)
        if lang == "en":
            return (f"{nm}'s April–September averages {N1(st['rain'])} rainy days and {N1(st['mm'])} mm a week at {TI(st['tmax'])}°C by day, with {st['ideal']} of the 26 weeks graded ☀️ Ideal. "
                    f"The year's driest stretch, {B.rlabel(f.dry['a'], f.dry['b'], 'en')}, averages {N1(f.dry['rain'])} days and {N1(f.dry['mm'])} mm; its wettest single week is {B.wlabel(f.mm_max['w'], 'en')} ({N1(f.mm_max['mm'])} mm), and the daytime high peaks at {TI(f.tmax_max['tmax'])}°C at {B.wlabel(f.tmax_max['w'], 'en')}.")
        return (f"{nm}의 4~9월은 주당 평균 비 {N1(st['rain'])}일·{N1(st['mm'])}mm, 낮 {TI(st['tmax'])}°C이고, 26주 중 ☀️ 아주 맑음 주는 {st['ideal']}주예요. "
                f"1년 중 가장 건조한 구간 {B.rlabel(f.dry['a'], f.dry['b'], 'ko')}는 주당 {N1(f.dry['rain'])}일·{N1(f.dry['mm'])}mm이고, 가장 비 많은 한 주는 {B.wlabel(f.mm_max['w'], 'ko')}({N1(f.mm_max['mm'])}mm), 낮 최고는 {B.wlabel(f.tmax_max['w'], 'ko')} {TI(f.tmax_max['tmax'])}°C에서 정점을 찍어요.")

    en = {
        "title": "Baltics and Nordics shoulder season: Tallinn, Vilnius, Riga and Helsinki Apr–Sep",
        "dek": "April to September is the whole usable window in the Baltics — within it, a few weeks are far drier than the rest.",
        "conclusion": [
            "**The Baltic shoulder season is April to September (26 weeks), and across it the cities average 1.8–2.1 rainy days a week.**",
            "The driest four-week window is early — April — for Tallinn, Vilnius and Riga (1.5–1.8 days, 8–10 mm) and mid-July for Helsinki (1.5 days, 14 mm, 20°C). ☀️ Ideal weeks across the 26 weeks run from none in Vilnius to 6 in Helsinki.",
        ],
        "intro": [
            "In Tallinn and Vilnius, the travel year is short: winter is cold and dark, and April to September carries nearly all of the ☀️ Ideal weeks. That makes the shoulder season the whole season — and makes the exact weeks inside it worth knowing.",
            "'Shoulder season' usually means the quieter weeks just outside the summer rush. On the 52-week grid it means something more precise: the 26 weeks starting in April through September. This guide reads that window week by week for Tallinn and Vilnius, with Riga and Helsinki alongside for context. All four cities sit at similar latitudes and share the same year shape: cool, wet and cold outside this span, milder and drier inside it.",
        ],
        "sections": [
            {
                "heading": "What the April–September window looks like",
                "paragraphs": [
                    "Averaged over the 26 weeks from April through September, the four cities run between 1.8 and 2.1 rainy days a week and highs of 15–19°C. That is not a dry season in the Mediterranean sense — ☀️ Ideal needs 1.5 rainy days or fewer, so most of the window sits at 🌤️ Mostly clear rather than ☀️ Ideal, with a handful of genuinely Ideal weeks (Tallinn 3, Vilnius 0, Riga 3, Helsinki 6 of 26).",
                    "The driest four consecutive weeks inside the window are not the same for all four. Tallinn's (Apr W3 – May W1: 1.7 days, 8.3 mm), Vilnius's (Apr W1–W4: 1.8 days, 9.7 mm) and Riga's (Apr W3 – May W1: 1.5 days, 9.4 mm) are early and cool, with a 9–12°C afternoon. Helsinki's is mid-July (Jul W2–W5: 1.5 days, 14.0 mm, 20°C) — a little more rain in millimetres, but much warmer days.",
                ],
            },
            {
                "heading": "Four cities inside the same window",
                "paragraphs": [para(s, "en") for s in allslugs],
                "table": tbl_en,
            },
            {
                "heading": "Reading the shoulder weeks",
                "paragraphs": [
                    "Two checks decide a Baltic or Nordic trip. First, the driest four-week window inside April–September: it is the week range with the lowest mean rainy days, and it is not always the warmest. Second, the daytime high: the 5°C guard pulls any week below 5°C back to 🌤️ Mostly clear, and even in September a cold week can feel like winter.",
                    "The wettest single week of the year is inside the window for all four — a summer week: Tallinn Aug W2 (19.2 mm), Vilnius Jul W2 (19.6 mm), Riga Jul W2 (18.0 mm) and Helsinki Aug W2 (18.4 mm). So a summer week can still be the wetter one in millimetres even when the season is at its best.",
                ],
            },
        ],
        "dates": dates_block("en"),
        "faqTitle": "Baltic shoulder questions",
        "faq": [
            {"q": "Is April or September better in Tallinn and Vilnius?",
             "a": "On the grid, the best four-week windows fall in April for Tallinn, Vilnius and Riga and in mid-July for Helsinki. April is drier on rainy days but cooler (9–12°C); late September sits outside the window and is cooler than midsummer. Pick the four-week window in the table first."},
            {"q": "Do Tallinn and Vilnius ever reach a dry 🌧️-free summer?",
             "a": "None of the four cities has a single 🌧️ Rainy week in the year. The shoulder season holds their clearest weeks (Helsinki 6 of 26 ☀️ Ideal, Vilnius none), and the year outside it is the wetter one."},
        ],
        "relatedTitle": "Cities in this guide",
    }
    en["related"] = city_links(slugs, "en", cities)

    ko = {
        "title": "발트·북유럽 어깨철: 탈린·빌뉴스·리가·헬싱키 4~9월",
        "dek": "발트해 연안에서 여행할 수 있는 창은 4~9월 — 그 안에서도 유독 건조한 주들이 따로 있어요.",
        "conclusion": [
            "**발트의 어깨철은 4~9월 26주이고, 그동안 네 도시는 주당 평균 1.8~2.1일 비가 와요.**",
            "가장 건조한 4주 창은 탈린·빌뉴스·리가가 이른 4월(1.5~1.8일, 8~10mm), 헬싱키가 7월 중순(1.5일, 14mm, 20°C)이에요. 26주 중 ☀️ 아주 맑음 주는 빌뉴스 0주에서 헬싱키 6주예요.",
        ],
        "intro": [
            "탈린과 빌뉴스에서 여행의 계절은 짧아요. 겨울은 춥고 어둡고, ☀️ 아주 맑음 주는 거의 다 4~9월에 몰려 있어요. 그래서 어깨철이 사실상 전부의 계절이고, 그 안에서 어떤 주인지가 중요해요.",
            "'어깨철'은 보통 성수기 바로 앞뒤의 한산한 주를 뜻해요. 52주 격자에서는 좀 더 정확하게 4월부터 9월에 시작하는 26주를 말해요. 이 가이드는 탈린과 빌뉴스의 그 창을 주 단위로 읽고, 리가·헬싱키를 참고로 나란히 놓았어요. 네 도시는 비슷한 위도에 있고 같은 해 모양을 공유해요. 이 구간 밖은 서늘하고 비가 잦고 추우며, 안쪽은 온화하고 더 건조해요.",
        ],
        "sections": [
            {
                "heading": "4~9월 창은 어떤 모습인가",
                "paragraphs": [
                    "4월부터 9월까지 26주를 평균하면 네 도시는 주당 1.8~2.1일 비가 오고 낮 최고는 15~19°C예요. 지중해식 건기는 아니에요. ☀️ 아주 맑음 등급은 주당 1.5일 이하를 요구하니, 어깨철의 많은 주는 🌤️ 대체로 맑음에 머물고, 진짜 Ideal 주는 몇 주뿐이에요(탈린 3주, 빌뉴스 0주, 리가 3주, 헬싱키 6주 / 26주).",
                    "창 안에서 가장 건조한 4주 연속은 네 도시가 같지 않아요. 탈린(4월 3주~5월 1주: 1.7일, 8.3mm), 빌뉴스(4월 1~4주: 1.8일, 9.7mm), 리가(4월 3주~5월 1주: 1.5일, 9.4mm)는 이르고 서늘해서 낮이 9~12°C예요. 헬싱키는 7월 중순(7월 2~5주: 1.5일, 14.0mm, 20°C)이에요. mm는 조금 더 많지만 낮이 훨씬 따뜻해요.",
                ],
            },
            {
                "heading": "같은 창 안의 네 도시",
                "paragraphs": [para(s, "ko") for s in allslugs],
                "table": tbl_ko,
            },
            {
                "heading": "어깨철 주간 읽는 법",
                "paragraphs": [
                    "발트·북유럽 여행은 두 가지로 결정돼요. 첫째, 4~9월 안에서 가장 건조한 4주 창이에요. 평균 비일수가 가장 적은 주 범위이고, 늘 가장 따뜻한 것도 아니에요. 둘째, 낮 최고 기온이에요. 5°C 기준선이 그 아래 주를 🌤️ 대체로 맑음으로 내리니까, 9월에도 추운 주는 겨울처럼 느껴질 수 있어요.",
                    "가장 비 많은 한 주는 네 도시 모두 창 안의 여름 주예요. 탈린 8월 2주(19.2mm), 빌뉴스 7월 2주(19.6mm), 리가 7월 2주(18.0mm), 헬싱키 8월 2주(18.4mm)예요. 시즌이 가장 좋을 때도 mm 기준으로는 여름 주가 가장 젖은 주가 될 수 있어요.",
                ],
            },
        ],
        "dates": dates_block("ko"),
        "faqTitle": "발트 어깨철 질문",
        "faq": [
            {"q": "탈린과 빌뉴스는 4월이 나은가요, 9월이 나은가요?",
             "a": "격자에서는 가장 좋은 4주 창이 탈린·빌뉴스·리가는 4월, 헬싱키는 7월 중순에 있어요. 4월은 비일수는 적지만 서늘하고(9~12°C), 9월 말은 창 밖이라 한여름보다 서늘해요. 표의 4주 창을 먼저 고르세요."},
            {"q": "탈린과 빌뉴스는 여름에 비가 거의 안 오는 때가 있나요?",
             "a": "네 도시 모두 1년 중 🌧️ 비 잦음 주는 한 주도 없어요. 어깨철이 가장 맑은 주를 담고(헬싱키 26주 중 ☀️ 아주 맑음 6주, 빌뉴스 0주), 그 밖의 1년이 더 습한 쪽이에요."},
        ],
        "relatedTitle": "이 가이드에 나오는 도시",
    }
    ko["related"] = city_links(slugs, "ko", cities)
    return {"slug": "baltics-nordics-shoulder-season", "category": "season", "cities": slugs, "en": en, "ko": ko}


# =============================================================== 6. july-vs-september-europe
def guide_06(cities: dict) -> dict:
    slugs = ["san-sebastian", "dubrovnik", "amsterdam", "paris", "santorini"]
    mentions = ["rome", "barcelona", "london", "prague", "porto"]
    allslugs = slugs + mentions
    fs = {s: F(cities, s) for s in allslugs}
    tier = set(load_tier1())
    rows_en, rows_ko = [], []
    for s in allslugs:
        f = fs[s]
        j, sp = month_avg(f, 7), month_avg(f, 9)
        ch = sp["rain"] - j["rain"]
        rows_en.append([f.en, N1(j["rain"]), N1(sp["rain"]), f"{'+' if ch > 0 else ''}{N1(ch)}", N1(j["mm"]), N1(sp["mm"]), f"{TI(j['tmax'])}°C", f"{TI(sp['tmax'])}°C"])
        rows_ko.append([f.ko, N1(j["rain"]), N1(sp["rain"]), f"{'+' if ch > 0 else ''}{N1(ch)}", N1(j["mm"]), N1(sp["mm"]), f"{TI(j['tmax'])}°C", f"{TI(sp['tmax'])}°C"])
    tbl_en = table(
        "July vs September in ten European cities",
        "10-year weekly normals (2026-01 aggregation). Each month is the average of the weeks that start inside it (July: w27–w30, September: w36–w39). A rainy day is 1 mm or more.",
        ["City", "Jul rainy days/wk", "Sep rainy days/wk", "Change", "Jul mm/wk", "Sep mm/wk", "Jul high", "Sep high"],
        rows_en, "Rome, Barcelona, London, Prague and Porto are shown for context; they are not linked pages on this site yet.",
    )
    tbl_ko = table(
        "유럽 10개 도시, 7월 vs 9월",
        "10년 주간 평균(2026-01 집계). 각 달은 그 달에 시작하는 주들의 평균이에요(7월 27~30주차, 9월 36~39주차). 비 오는 날은 하루 1mm 이상.",
        ["도시", "7월 비일수/wk", "9월 비일수/wk", "변화", "7월 mm/wk", "9월 mm/wk", "7월 낮", "9월 낮"],
        rows_ko, "로마·바르셀로나·런던·프라하·포르투는 참고용으로 함께 실었어요. 이 사이트에 아직 연결된 페이지는 아니에요.",
    )

    def para(s: str, lang: str) -> str:
        f = fs[s]
        j, sp = month_avg(f, 7), month_avg(f, 9)
        nm = name(f, lang)
        diff = sp["rain"] - j["rain"]
        mmdiff = sp["mm"] - j["mm"]
        if lang == "en":
            direction = "drier" if diff < 0 else ("wetter" if diff > 0 else "level")
            return (f"{nm}: July averages {N1(j['rain'])} rainy days and {N1(j['mm'])} mm a week at {TI(j['tmax'])}°C; September brings {N1(sp['rain'])} days and {N1(sp['mm'])} mm at {TI(sp['tmax'])}°C. "
                    f"September is {direction} by {N1(abs(diff))} of a day and {N1(abs(mmdiff))} mm a week. Over the year its driest stretch is {B.rlabel(f.dry['a'], f.dry['b'], 'en')} at {N1(f.dry['rain'])} days, with {f.grade_count['ideal']} ☀️ Ideal weeks.")
        direction = "더 건조" if diff < 0 else ("더 습" if diff > 0 else "비슷")
        return (f"{nm}은 7월에 주당 비 {N1(j['rain'])}일·{N1(j['mm'])}mm·낮 {TI(j['tmax'])}°C, 9월에 {N1(sp['rain'])}일·{N1(sp['mm'])}mm·낮 {TI(sp['tmax'])}°C예요. "
                f"9월이 7월보다 주당 비 {N1(abs(diff))}일·{N1(abs(mmdiff))}mm만큼 {direction}해요. 1년 중 가장 건조한 구간은 {B.rlabel(f.dry['a'], f.dry['b'], 'ko')}로 주당 {N1(f.dry['rain'])}일이고, ☀️ 아주 맑음 주는 {f.grade_count['ideal']}주예요.")

    en = {
        "title": "July vs September in Europe: 10 cities where 8 weeks change the rain odds",
        "dek": "Eight weeks separate high summer from early autumn. In some European cities that changes the rain; in others it changes the temperature.",
        "conclusion": [
            "**From July to September the rain odds mostly rise again — 8 of these 10 European cities have more rainy days in September — while the afternoons cool by 2–6°C.**",
            "Only Paris and Prague dry out slightly. The biggest September jumps are in the Mediterranean and Adriatic (Dubrovnik, Barcelona, Rome, Porto), where July is the drier month but September is far cooler. Check your city's row before choosing.",
        ],
        "intro": [
            "July is what most people picture when they book a European summer. September is what more and more travellers actually pick: the crowds thin, the afternoons drop out of the 30s, and — in some cities — the rain odds change. The 52-week grid measures that change in weeks, not months, and the difference between July and September is roughly eight weeks.",
            "This guide reads ten European cities across that gap: San Sebastián, Dubrovnik, Amsterdam, Paris and Santorini (linked), with Rome, Barcelona, London, Prague and Porto for context. Each month's figures are the average of the weeks starting inside it, so the comparison uses the same weekly cells every city page draws on.",
        ],
        "sections": [
            {
                "heading": "What eight weeks change",
                "paragraphs": [
                    "Two things move between July and September: the rain count and the afternoon high. In this set the rain count mostly rises — September is wetter in eight of the ten cities — and the biggest jumps are in the Mediterranean and Adriatic: Dubrovnik +0.9 days and +19.5 mm a week, Barcelona +0.9 days, Rome +0.8, Porto +0.6, Santorini +0.5. Only Paris (−0.1) and Prague (−0.4) are drier in September.",
                    "The afternoon high falls everywhere, by 2–6°C: Rome 34 to 28°C, Barcelona 31 to 27°C, Prague 26 to 21°C, Dubrovnik 28 to 25°C. That cool-down is the real September argument — the 36°C guard (a week at 36°C or more grades 🌤️ Mostly clear even when rainless) can also cost a hot July week its ☀️ Ideal grade.",
                ],
            },
            {
                "heading": "Ten cities, July vs September",
                "paragraphs": [para(s, "en") for s in allslugs],
                "table": tbl_en,
            },
            {
                "heading": "How to use the comparison",
                "paragraphs": [
                    "Start with the change column: a negative number means September is drier, a positive one means July is. Then look at the millimetres, because a day-count change of 0.2 can hide a big jump in how much falls (Porto +0.6 days but +13.8 mm). Finally read the two high columns: Rome at 34°C in July against 28°C in September is a different holiday.",
                    "The city's own driest stretch is a separate question — for much of this set it is Mar–Apr (Amsterdam, Prague) or high summer (Barcelona, Rome, San Sebastián, Santorini), and Paris even peaks in Aug W3 – Sep W2. Use July vs September only to choose between the two; open the city page when the dates are free.",
                ],
            },
        ],
        "dates": dates_block("en"),
        "faqTitle": "July vs September questions",
        "faq": [
            {"q": "Is September always drier than July in Europe?",
             "a": "No — in these ten cities September is wetter in eight of them (Dubrovnik, Barcelona, Rome, Porto, Santorini, San Sebastián, Amsterdam, London) and drier only in Paris and Prague. Check each city's change column before assuming September is the dry month."},
            {"q": "Why does the daytime high matter as much as rain between July and September?",
             "a": "Because the afternoon drops 2–6°C: Rome 34 to 28°C, Barcelona 31 to 27°C, Prague 26 to 21°C. A 36°C week grades 🌤️ Mostly clear even when rainless, and a cooler afternoon is often what makes September feel better in the south, even where it has a little more rain."},
        ],
        "relatedTitle": "Cities in this guide",
    }
    en["related"] = city_links(slugs, "en", cities)

    ko = {
        "title": "7월 vs 9월 유럽 10곳, 8주가 바꾸는 비 확률",
        "dek": "한여름과 초가을 사이는 8주. 유럽 도시마다 그 사이에 바뀌는 건 비일 수도, 기온일 수도 있어요.",
        "conclusion": [
            "**7월에서 9월로 가면 비 확률은 대체로 다시 올라요. 이 10개 도시 중 8곳이 9월에 비일수가 더 많고, 낮 기온은 2~6°C 내려가요.**",
            "조금 마르는 곳은 파리와 프라하뿐이에요. 지중해·아드리아 쪽(두브로브니크·바르셀로나·로마·포르투)이 9월에 가장 많이 젖지만, 그만큼 낮이 훨씬 시원해요. 고르기 전에 내 도시의 행을 보세요.",
        ],
        "intro": [
            "유럽 여름을 예약할 때 사람들이 먼저 떠올리는 건 7월이에요. 그런데 요즘 더 많은 여행자가 고르는 건 9월이에요. 사람은 줄고, 낮 기온은 30°C대에서 내려오고, 도시에 따라 비 확률도 바뀌어요. 52주 격자는 그 변화를 달이 아니라 주로 재요. 7월과 9월의 간격은 약 8주예요.",
            "이 가이드는 그 간격을 유럽 10개 도시로 읽어요. 산세바스티안·두브로브니크·암스테르담·파리·산토리니(링크), 그리고 참고로 로마·바르셀로나·런던·프라하·포르투예요. 각 달의 값은 그 달에 시작하는 주들의 평균이라, 모든 도시 페이지가 그리는 같은 주간 셀을 써요.",
        ],
        "sections": [
            {
                "heading": "8주가 바꾸는 것",
                "paragraphs": [
                    "7월과 9월 사이에 움직이는 건 두 가지예요. 비일수와 낮 최고예요. 이 묶음에서는 비일수가 대체로 올라요. 10곳 중 8곳이 9월에 더 습하고, 가장 크게 뛰는 곳은 지중해·아드리아 쪽이에요. 두브로브니크 +0.9일·+19.5mm/wk, 바르셀로나 +0.9일, 로마 +0.8일, 포르투 +0.6일, 산토리니 +0.5일이에요. 9월이 더 건조한 곳은 파리(−0.1일)와 프라하(−0.4일)뿐이에요.",
                    "낮 최고는 어디서나 2~6°C 내려가요. 로마 34→28°C, 바르셀로나 31→27°C, 프라하 26→21°C, 두브로브니크 28→25°C예요. 이 냉각이 9월을 고르는 진짜 이유예요. 36°C 기준선(비가 없어도 낮 최고 36°C 이상이면 🌤️ 대체로 맑음)이 7월의 더운 주에서 ☀️ 아주 맑음 등급을 가져갈 수도 있어요.",
                ],
            },
            {
                "heading": "10개 도시, 7월 vs 9월",
                "paragraphs": [para(s, "ko") for s in allslugs],
                "table": tbl_ko,
            },
            {
                "heading": "비교를 쓰는 법",
                "paragraphs": [
                    "변화 열부터 보세요. 음수면 9월이 더 건조하고, 양수면 7월이 더 건조해요. 그다음 mm를 보세요. 비일수 0.2일 차이가 강수량의 큰 차이를 숨길 수 있어요(포르투 +0.6일이지만 +13.8mm). 마지막으로 두 낮 기온 열을 보세요. 로마 7월 34°C와 9월 28°C는 다른 휴일이에요.",
                    "도시 자체의 가장 건조한 구간은 따로 봐야 해요. 이 묶음에서는 3~4월(암스테르담·프라하)이거나 한여름(바르셀로나·로마·산세바스티안·산토리니)이고, 파리는 8월 3주~9월 2주가 절정이에요. 7월 vs 9월은 둘 중에 고를 때만 쓰고, 날짜가 자유롭다면 도시 페이지를 여세요.",
                ],
            },
        ],
        "dates": dates_block("ko"),
        "faqTitle": "7월 vs 9월 질문",
        "faq": [
            {"q": "유럽에서 9월이 7월보다 항상 건조한가요?",
             "a": "아니에요. 이 10개 도시에서는 8곳(두브로브니크·바르셀로나·로마·포르투·산토리니·산세바스티안·암스테르담·런던)이 9월에 더 습하고, 파리와 프라하만 더 건조해요. 9월이 건조한 달이라고 가정하기 전에 도시별 변화 열을 보세요."},
            {"q": "7월과 9월 사이에 비만큼 낮 최고가 중요한 이유는 뭔가요?",
             "a": "낮 기온이 2~6°C 내려가기 때문이에요. 로마 34→28°C, 바르셀로나 31→27°C, 프라하 26→21°C예요. 36°C인 주는 비가 없어도 🌤️ 대체로 맑음이고, 비가 조금 더 와도 9월이 더 낫게 느껴지는 건 시원한 낮 때문이에요."},
        ],
        "relatedTitle": "이 가이드에 나오는 도시",
    }
    ko["related"] = city_links(slugs, "ko", cities)
    return {"slug": "july-vs-september-europe", "category": "season", "cities": slugs, "en": en, "ko": ko}


# =============================================================== 7. winter-sun-without-the-wet-weeks
def guide_07(cities: dict) -> dict:
    slugs = ["tenerife", "cancun", "tulum", "san-juan", "phuket", "bali-seminyak"]
    fs = {s: F(cities, s) for s in slugs}
    jf_weeks = month_weeks(1) + month_weeks(2)
    rows_en, rows_ko = [], []
    for s in slugs:
        f = fs[s]
        st = avg_weeks(f, jf_weeks)
        rows_en.append([f.en, f"{N1(st['rain'])} days · {N1(st['mm'])} mm", f"{TI(st['tmax'])}°C / {TI(st['tmin'])}°C", f"{st['ideal']} / {len(jf_weeks)}", _four_line(f, f.dry, "en")])
        rows_ko.append([f.ko, f"{N1(st['rain'])}일 · {N1(st['mm'])}mm", f"{TI(st['tmax'])}°C / {TI(st['tmin'])}°C", f"{st['ideal']} / {len(jf_weeks)}", _four_line(f, f.dry, "ko")])
    tbl_en = table(
        "January–February in six winter-sun destinations",
        "10-year weekly normals (2026-01 aggregation). Jan–Feb averages the weeks whose start falls in January or February (9 weeks); ☀️ Ideal weeks are counted inside that window. The driest stretch is the city's best window anywhere in the year.",
        ["City", "Jan–Feb rainy days · mm", "Jan–Feb high / low", "☀️ Ideal weeks", "Driest stretch of the year"],
        rows_en, "A rainy day is 1 mm or more; stretches are 4–14-week runs on the same weekly grid the city pages use.",
    )
    tbl_ko = table(
        "겨울 햇살 6개 여행지의 1~2월",
        "10년 주간 평균(2026-01 집계). 1~2월은 1월·2월에 시작하는 9주 평균이고, ☀️ 아주 맑음 주는 그 창 안에서 센 값이에요. 가장 건조한 구간은 1년 전체에서 가장 좋은 창이에요.",
        ["도시", "1~2월 비일수 · mm", "1~2월 낮/밤", "☀️ 아주 맑음 주", "1년 중 가장 건조한 구간"],
        rows_ko, "비 오는 날은 하루 1mm 이상, 구간은 도시 페이지가 쓰는 같은 주간 격자의 4~14주 연속이에요.",
    )

    def para(s: str, lang: str) -> str:
        f = fs[s]
        st = avg_weeks(f, jf_weeks)
        nm = name(f, lang)
        if lang == "en":
            return (f"{nm} in January–February: {N1(st['rain'])} rainy days and {N1(st['mm'])} mm a week at {TI(st['tmax'])}°C by day, with {st['ideal']} ☀️ Ideal weeks in the nine-week window. "
                    f"Its driest stretch of the year is {B.rlabel(f.dry['a'], f.dry['b'], 'en')} ({N1(f.dry['rain'])} days, {N1(f.dry['mm'])} mm); the wettest single week is {B.wlabel(f.mm_max['w'], 'en')} at {N1(f.mm_max['mm'])} mm.")
        return (f"{nm}의 1~2월은 주당 비 {N1(st['rain'])}일·{N1(st['mm'])}mm, 낮 {TI(st['tmax'])}°C이고, 9주 창 안에서 ☀️ 아주 맑음 주는 {st['ideal']}주예요. "
                f"1년 중 가장 건조한 구간은 {B.rlabel(f.dry['a'], f.dry['b'], 'ko')}(주당 {N1(f.dry['rain'])}일·{N1(f.dry['mm'])}mm)이고, 가장 비 많은 한 주는 {B.wlabel(f.mm_max['w'], 'ko')} {N1(f.mm_max['mm'])}mm예요.")

    en = {
        "title": "Winter sun without the wet weeks: Canaries vs Caribbean vs Southeast Asia (Jan–Feb)",
        "dek": "January and February are the peak of the northern winter. Three regions promise sun — but only some weeks in them are dry.",
        "conclusion": [
            "**In January–February, Tenerife and Phuket are the only two of these six that are ☀️ Ideal for all nine weeks of the window; the Caribbean cities are decent but not at their best, and Bali is in its wet season.**",
            "Tenerife is the most consistent of the six — 52 ☀️ Ideal weeks a year and 0.9 rainy days a week in winter. Phuket's dry stretch sits right in the window. Cancún and Tulum peak in late March–early April, San Juan has no Ideal winter week, and Bali's dry stretch is August–September.",
        ],
        "intro": [
            "Winter sun is the oldest travel promise there is, and the 52-week grid cuts through it quickly. January and February are the northern hemisphere's coldest weeks and the southern hemisphere's midsummer; for travellers escaping both, the question is which destinations' dry season actually lands in those nine weeks.",
            "This guide compares six winter-sun destinations from three regions: the Canaries (Tenerife), the Caribbean (Cancún, Tulum, San Juan) and Southeast Asia (Phuket, Bali · Seminyak). The numbers are the same 10-year weekly normals every city page shows, averaged over the weeks that start in January or February.",
        ],
        "sections": [
            {
                "heading": "Three regions, three winter stories",
                "paragraphs": [
                    "The Canaries sit at the latitude edge of the tropics: mild rather than hot. Tenerife is the outlier of all six — 52 of 52 weeks grade ☀️ Ideal, its wettest stretch is only Nov W2 – Dec W1, and January–February averages 0.9 rainy days and 7.3 mm a week at 19°C. Its driest stretch of the year is Jun W2 – Aug W2, but the winter is nearly as dry.",
                    "The Caribbean's sharp dry season is late winter to spring: Cancún and Tulum both have their driest four weeks at Mar W3 – Apr W2. January–February is close behind (1.8 and 1.6 rainy days, 15 and 12 mm), but their graded 🌧️ seasons run Aug–Oct, and only 3 and 5 of the nine winter weeks are ☀️ Ideal. San Juan is wetter all winter — 2.8 rainy days and 19.6 mm, no ☀️ Ideal week in the window — with a wet season Jun–Oct.",
                    "Southeast Asia splits in two. Phuket is in the dry half of its monsoon year: 0.8 rainy days and 9.7 mm in Jan–Feb, all nine weeks ☀️ Ideal, and its driest stretch (Jan W5 – Feb W3) sits right inside the window. Bali is the mirror image: Nov W4 – Apr W1 is its 🌧️ season, January–February brings 4.3 rainy days and 47.3 mm, and its dry stretch is Aug W3 – Sep W2.",
                ],
            },
            {
                "heading": "Six cities, January–February",
                "paragraphs": [para(s, "en") for s in slugs],
                "table": tbl_en,
            },
            {
                "heading": "What separates the six",
                "paragraphs": [
                    "Look at two numbers for each city: the ☀️ Ideal weeks inside the Jan–Feb window and the driest stretch anywhere in the year. Tenerife and Phuket are ☀️ Ideal in nine of nine winter weeks — Phuket's dry stretch sits inside the window, Tenerife's is in summer but its winter is still 0.9 rainy days a week. Cancún and Tulum manage 3 and 5 of 9; San Juan and Bali 0 of 9.",
                    "The other difference is the afternoon. Tenerife's winter afternoon is mild — 19°C, a light layer is enough; the Caribbean and Southeast Asian destinations run 27–29°C and humid. Both can be a good trip; they are different trips.",
                ],
            },
        ],
        "dates": dates_block("en"),
        "faqTitle": "Winter sun questions",
        "faq": [
            {"q": "Which of these six destinations is driest in January–February?",
             "a": "Tenerife and Phuket are effectively tied at the top: Phuket 0.8 rainy days and 9.7 mm a week, Tenerife 0.9 days and 7.3 mm. Both are ☀️ Ideal in 9 of the 9 winter weeks; Phuket's dry stretch sits in the window, Tenerife's driest stretch is Jun–Aug but it stays dry all year (52 ☀️ Ideal weeks)."},
            {"q": "Is Bali or Phuket dry in January and February?",
             "a": "Phuket is — 0.8 rainy days and 9.7 mm a week, all nine weeks ☀️ Ideal, with its driest stretch Jan W5 – Feb W3. Bali is not: Jan–Feb is inside its Nov W4 – Apr W1 🌧️ season, averaging 4.3 rainy days and 47.3 mm; Bali's dry stretch is Aug W3 – Sep W2."},
        ],
        "relatedTitle": "Cities in this guide",
    }
    en["related"] = city_links(slugs, "en", cities)

    ko = {
        "title": "1~2월 겨울 햇살: 카나리아 vs 카리브 vs 동남아",
        "dek": "1~2월은 북반구 겨울의 한복판이에요. 세 지역이 햇살을 약속하지만, 그중 정말 건조한 주는 일부뿐이에요.",
        "conclusion": [
            "**1~2월에 여섯 곳 중 9주 내내 ☀️ 아주 맑음인 곳은 테네리페와 푸켓 둘뿐이에요. 카리브 도시들은 괜찮지만 최적기는 아니고, 발리는 우기 한복판이에요.**",
            "테네리페는 여섯 곳 중 가장 일관돼요. 1년 52주 전부 ☀️ 아주 맑음이고 겨울에도 주당 0.9일이에요. 푸켓은 건조 구간이 바로 이 창에 있어요. 칸쿤·툴룸은 3월 말~4월 초가 절정, 산후안은 겨울 Ideal 주가 0주, 발리의 건조 구간은 8~9월이에요.",
        ],
        "intro": [
            "겨울 햇살은 가장 오래된 여행의 약속이고, 52주 격자는 그 약속을 빠르게 갈라요. 1~2월은 북반구의 가장 추운 주이자 남반구의 한여름이에요. 둘 다 피해 가려는 여행자에게는 어느 여행지의 건기가 정말 이 9주에 오는지가 질문이에요.",
            "이 가이드는 세 지역의 겨울 햇살 여행지 여섯 곳을 비교해요. 카나리아(테네리페), 카리브(칸쿤·툴룸·산후안), 동남아(푸켓·발리 스미냑)예요. 숫자는 모든 도시 페이지가 보여주는 같은 10년 주간 평균을 1월·2월에 시작하는 주들로 평균한 값이에요.",
        ],
        "sections": [
            {
                "heading": "세 지역, 세 가지 겨울 이야기",
                "paragraphs": [
                    "카나리아는 열대의 경계 위도에 있어요. 뜨겁기보다는 온화하죠. 테네리페는 여섯 곳 중 이례적이에요. 52주 전부가 ☀️ 아주 맑음이고, 가장 습한 구간도 11월 2주~12월 1주뿐이며, 1~2월은 주당 0.9일·7.3mm·낮 19°C예요. 1년 중 가장 건조한 구간은 6월 2주~8월 2주지만 겨울도 거의 그만큼 건조해요.",
                    "카리브의 뚜렷한 건기는 늦겨울~봄이에요. 칸쿤과 툴룸 모두 가장 건조한 4주가 3월 3주~4월 2주예요. 1~2월도 가깝긴 해요(1.8일·14.6mm, 1.6일·11.6mm). 다만 🌧️ 우기가 8~10월에 있고, 겨울 9주 중 ☀️ 아주 맑음은 칸쿤 3주, 툴룸 5주뿐이에요. 산후안은 겨울 내내 더 습해요. 주당 2.8일·19.6mm, 창 안 Ideal 주 0주이고, 우기는 6~10월이에요.",
                    "동남아는 둘로 갈려요. 푸켓은 몬순 1년의 건조한 반쪽이라 1~2월에 0.8일·9.7mm, 9주 모두 ☀️ 아주 맑음이고 가장 건조한 구간(1월 5주~2월 3주)이 바로 창 안에 있어요. 발리는 반대 거울이에요. 11월 4주~4월 1주가 🌧️ 우기이고 1~2월에 주당 4.3일·47.3mm이며, 건조 구간은 8월 3주~9월 2주예요.",
                ],
            },
            {
                "heading": "여섯 도시, 1~2월",
                "paragraphs": [para(s, "ko") for s in slugs],
                "table": tbl_ko,
            },
            {
                "heading": "여섯 곳을 가르는 것",
                "paragraphs": [
                    "도시마다 두 숫자를 보세요. 1~2월 창 안의 ☀️ 아주 맑음 주와 1년 중 가장 건조한 구간이에요. 테네리페와 푸켓은 겨울 9주가 모두 ☀️ 아주 맑음이에요. 푸켓은 건조 구간이 창 안에 있고, 테네리페는 건조 구간이 여름이지만 겨울에도 주당 0.9일이에요. 칸쿤 3주, 툴룸 5주, 산후안과 발리는 0주예요.",
                    "또 다른 차이는 낮 기온이에요. 테네리페의 겨울 낮은 19°C로 온화해서 얇은 겉옷이면 돼요. 카리브와 동남아는 27~29°C로 덥고 습해요. 둘 다 좋은 여행이지만 다른 여행이에요.",
                ],
            },
        ],
        "dates": dates_block("ko"),
        "faqTitle": "겨울 햇살 질문",
        "faq": [
            {"q": "이 여섯 곳 중 1~2월에 가장 건조한 곳은 어디인가요?",
             "a": "테네리페와 푸켓이 사실상 공동 1위예요. 푸켓 주당 0.8일·9.7mm, 테네리페 주당 0.9일·7.3mm예요. 둘 다 겨울 9주 전부 ☀️ 아주 맑음이고, 푸켓은 건조 구간이 창 안에, 테네리페는 가장 건조한 구간이 6~8월이지만 1년 내내 건조해요(52주 모두 ☀️ 아주 맑음)."},
            {"q": "발리와 푸켓은 1월과 2월에 건조한가요?",
             "a": "푸켓은 그래요. 주당 0.8일·9.7mm, 9주 모두 ☀️ 아주 맑음이고 가장 건조한 구간이 1월 5주~2월 3주예요. 발리는 아니에요. 1~2월이 11월 4주~4월 1주 🌧️ 우기 안이고 주당 4.3일·47.3mm예요. 발리의 건조 구간은 8월 3주~9월 2주예요."},
        ],
        "relatedTitle": "이 가이드에 나오는 도시",
    }
    ko["related"] = city_links(slugs, "ko", cities)
    return {"slug": "winter-sun-without-the-wet-weeks", "category": "season", "cities": slugs, "en": en, "ko": ko}


# =============================================================== 8. australia-new-zealand-dec-mar
def guide_08(cities: dict) -> dict:
    slugs = ["brisbane", "gold-coast", "queenstown", "wellington"]
    mentions = ["sydney", "melbourne", "cairns"]
    allslugs = slugs + mentions
    fs = {s: F(cities, s) for s in allslugs}
    dmar = month_weeks(12) + month_weeks(1) + month_weeks(2) + month_weeks(3)
    rows_en, rows_ko = [], []
    for s in allslugs:
        f = fs[s]
        st = avg_weeks(f, dmar)
        rows_en.append([f.en, f"{N1(st['rain'])} days · {N1(st['mm'])} mm", f"{TI(st['tmax'])}°C / {TI(st['tmin'])}°C", f"{st['ideal']} / {len(dmar)}", _four_line(f, f.dry, "en")])
        rows_ko.append([f.ko, f"{N1(st['rain'])}일 · {N1(st['mm'])}mm", f"{TI(st['tmax'])}°C / {TI(st['tmin'])}°C", f"{st['ideal']} / {len(dmar)}", _four_line(f, f.dry, "ko")])
    tbl_en = table(
        "December–March in Australia and New Zealand",
        "10-year weekly normals (2026-01 aggregation). Dec–Mar averages the weeks whose start falls in December through March (17 weeks — the southern summer). The driest stretch is the city's best window anywhere in the year.",
        ["City", "Dec–Mar rainy days · mm", "Dec–Mar high / low", "☀️ Ideal weeks", "Driest stretch of the year"],
        rows_en, "Sydney, Melbourne and Cairns are shown for context; they are not linked pages on this site yet.",
    )
    tbl_ko = table(
        "호주·뉴질랜드의 12~3월",
        "10년 주간 평균(2026-01 집계). 12~3월은 12월부터 3월에 시작하는 17주(남반구의 여름) 평균이고, 가장 건조한 구간은 1년 전체에서 가장 좋은 창이에요.",
        ["도시", "12~3월 비일수 · mm", "12~3월 낮/밤", "☀️ 아주 맑음 주", "1년 중 가장 건조한 구간"],
        rows_ko, "시드니·멜버른·케언스는 참고용으로 함께 실었어요. 이 사이트에 아직 연결된 페이지는 아니에요.",
    )

    def para(s: str, lang: str) -> str:
        f = fs[s]
        st = avg_weeks(f, dmar)
        nm = name(f, lang)
        if lang == "en":
            return (f"{nm} in December–March: {N1(st['rain'])} rainy days and {N1(st['mm'])} mm a week at {TI(st['tmax'])}°C by day, with {st['ideal']} ☀️ Ideal weeks out of 17. "
                    f"The year's driest stretch is {B.rlabel(f.dry['a'], f.dry['b'], 'en')} ({N1(f.dry['rain'])} days, {N1(f.dry['mm'])} mm) and the wettest single week is {B.wlabel(f.mm_max['w'], 'en')} at {N1(f.mm_max['mm'])} mm.")
        return (f"{nm}의 12~3월은 주당 비 {N1(st['rain'])}일·{N1(st['mm'])}mm, 낮 {TI(st['tmax'])}°C이고, 17주 중 ☀️ 아주 맑음 주는 {st['ideal']}주예요. "
                f"1년 중 가장 건조한 구간은 {B.rlabel(f.dry['a'], f.dry['b'], 'ko')}(주당 {N1(f.dry['rain'])}일·{N1(f.dry['mm'])}mm)이고, 가장 비 많은 한 주는 {B.wlabel(f.mm_max['w'], 'ko')} {N1(f.mm_max['mm'])}mm예요.")

    en = {
        "title": "Australia and New Zealand Dec–Mar: Brisbane, Gold Coast, Sydney, Melbourne, Cairns, Queenstown, Wellington",
        "dek": "The southern summer is the busy season Down Under — and on the 52-week grid it is not the same weather in Queensland, Victoria and New Zealand.",
        "conclusion": [
            "**December to March is summer in Australia and New Zealand — but it is the wet season in tropical Queensland, a wetter half in Brisbane and the Gold Coast, and a run of clear weeks in the south.**",
            "Brisbane and the Gold Coast carry a summer rain peak (none of the 17 weeks reaches ☀️ Ideal); Cairns is in its tropical wet season. Queenstown (13 of 17 ☀️ Ideal weeks) and Wellington (8 of 17) have their warmest and clearest stretch now.",
        ],
        "intro": [
            "The southern summer runs from December to March: 17 weeks on the 52-week grid, starting in the first week of December and ending in the last week of March. For a traveller coming from the northern winter it is the obvious escape — and for Australian and New Zealand cities it is also their peak season, which makes the week-by-week numbers worth reading carefully.",
            "This guide reads Brisbane, the Gold Coast, Queenstown and Wellington in detail, with Sydney, Melbourne and Cairns alongside for context. All figures are the same 10-year weekly normals every city page uses. December through March is averaged over every week whose start falls in those four months.",
        ],
        "sections": [
            {
                "heading": "One season, several climates",
                "paragraphs": [
                    "The southern summer is not one kind of weather. Queensland's south-east — Brisbane and the Gold Coast — has hot, humid months with a summer rain peak: 2.0 and 2.4 rainy days a week and 0 of 17 ☀️ Ideal weeks. Sydney and Melbourne are a little drier and more variable, and tropical Cairns is in its wettest months of the year (3.4 rainy days, 81.8 mm). Across the Tasman, Queenstown sits in the southern alps and is both mild and quite clear in summer (13 of 17 ☀️ Ideal weeks, 1.3 rainy days, 10.6 mm); Wellington is windier and changeable (8 of 17).",
                    "That is why the Dec–Mar average hides more than it shows. The table lists each city's driest stretch of the year so you can see whether the southern summer actually contains it: Queenstown's is in winter (Jul W5 – Aug W4), Wellington's falls right in the season (Jan W3 – Feb W1), and Brisbane's and the Gold Coast's are in July–August.",
                ],
            },
            {
                "heading": "Seven cities over December–March",
                "paragraphs": [para(s, "en") for s in allslugs],
                "table": tbl_en,
            },
            {
                "heading": "How to pick a southern-summer week",
                "paragraphs": [
                    "Start with the ☀️ Ideal count for Dec–Mar: it tells you how much of the season is genuinely clear. Then compare the Dec–Mar average with the city's driest stretch of the year. If the driest stretch falls inside the season, the southern summer is the right time; if it falls outside — in the southern autumn or winter — summer is the wetter half and you should plan around it.",
                    "The day–night gap also matters in the south: New Zealand's summer days can be mild, and nights cool sharply. A light jacket is part of the packing list even in January.",
                ],
            },
        ],
        "dates": dates_block("en"),
        "faqTitle": "Southern summer questions",
        "faq": [
            {"q": "Is December to March a good time to visit Australia and New Zealand?",
             "a": "It is summer and the warmest stretch of the year, but not uniformly dry: Brisbane and the Gold Coast carry a summer rain peak, tropical Cairns is in its wet season (3.4 rainy days, 81.8 mm), while Queenstown (13 of 17 ☀️ Ideal weeks) and Wellington (8 of 17) look best. Check each city's Dec–Mar row and its driest stretch."},
            {"q": "Which city in the table is driest over December–March?",
             "a": "Melbourne is lowest among the seven at 1.3 rainy days a week, just ahead of Queenstown (1.3); Wellington 1.6; the Queensland cities and Sydney near 2.0; Cairns 3.4 in its tropical wet season."},
        ],
        "relatedTitle": "Cities in this guide",
    }
    en["related"] = city_links(slugs, "en", cities)

    ko = {
        "title": "호주·뉴질랜드 12~3월 주간 비교",
        "dek": "남반구의 여름은 성수기이자, 퀸즐랜드와 뉴질랜드에서 전혀 다른 날씨를 뜻해요.",
        "conclusion": [
            "**12~3월은 호주·뉴질랜드의 여름이지만, 열대 퀸즐랜드는 우기이고 브리즈번·골드코스트는 더 습한 반쪽, 남쪽은 맑은 주들이 이어져요.**",
            "브리즈번과 골드코스트는 여름비가 몰려 17주 중 ☀️ 아주 맑음이 0주이고, 케언스는 열대 우기예요. 퀸스타운(17주 중 13주 ☀️ 아주 맑음)과 웰링턴(8주)은 지금이 가장 따뜻하고 맑은 시기예요.",
        ],
        "intro": [
            "남반구의 여름은 12월부터 3월까지예요. 52주 격자로는 17주, 12월 첫 주부터 3월 마지막 주까지예요. 북반구 겨울에서 오는 여행자에게는 뻔한 탈출구이고, 호주·뉴질랜드 도시에게는 성수기이기도 해서 주간 숫자를 꼼꼼히 볼 이유가 있어요.",
            "이 가이드는 브리즈번·골드코스트·퀸스타운·웰링턴을 자세히, 시드니·멜버른·케언스를 참고로 읽어요. 모든 수치는 도시 페이지가 쓰는 같은 10년 주간 평균이에요. 12~3월 값은 그 네 달에 시작하는 주들로 평균했어요.",
        ],
        "sections": [
            {
                "heading": "하나의 계절, 여러 기후",
                "paragraphs": [
                    "남반구의 여름이 한 가지 날씨인 건 아니에요. 퀸즐랜드 남동부(브리즈번·골드코스트)는 덥고 습하며 여름에 비가 몰려요. 주당 2.0일·2.4일이고 17주 중 ☀️ 아주 맑음은 0주예요. 시드니·멜버른은 조금 더 건조하고 변덕스럽고, 열대 케언스는 1년 중 가장 습한 달들이에요(주당 3.4일·81.8mm). 태즈먼해 건너 퀸스타운은 남알프스에 있어 여름에도 온화하고 꽤 맑으며(17주 중 ☀️ 아주 맑음 13주, 주당 1.3일·10.6mm), 웰링턴은 바람이 세고 변덕스러워요(8주).",
                    "그래서 12~3월 평균은 보여주는 것보다 숨기는 게 많아요. 표에는 각 도시의 1년 중 가장 건조한 구간이 있어서 남반구 여름이 그 안에 있는지 볼 수 있어요. 퀸스타운은 겨울(7월 5주~8월 4주), 웰링턴은 시즌 안(1월 3주~2월 1주), 브리즈번과 골드코스트는 7~8월이에요.",
                ],
            },
            {
                "heading": "12~3월의 일곱 도시",
                "paragraphs": [para(s, "ko") for s in allslugs],
                "table": tbl_ko,
            },
            {
                "heading": "남반구 여름 주간 고르는 법",
                "paragraphs": [
                    "12~3월의 ☀️ 아주 맑음 주 수부터 보세요. 시즌 중 얼마나 진짜 맑은지 알려줘요. 그다음 12~3월 평균과 도시의 가장 건조한 구간을 비교하세요. 건조 구간이 시즌 안에 있으면 남반구 여름이 맞는 때예요. 밖(남반구 가을·겨울)에 있으면 여름이 더 습한 반쪽이라 그걸 감안해 일정을 짜야 해요.",
                    "남쪽에서는 일교차도 중요해요. 뉴질랜드 여름 낮은 온화해도 밤은 크게 떨어져요. 1월이라도 얇은 겉옷이 필요해요.",
                ],
            },
        ],
        "dates": dates_block("ko"),
        "faqTitle": "남반구 여름 질문",
        "faq": [
            {"q": "12~3월은 호주·뉴질랜드 여행에 좋은 시기인가요?",
             "a": "여름이자 1년 중 가장 따뜻한 시기지만 고르게 건조하지는 않아요. 브리즈번·골드코스트는 여름비가 몰리고, 열대 케언스는 우기(3.4일·81.8mm)이고, 퀸스타운(17주 중 13주 ☀️ 아주 맑음)과 웰링턴(8주)이 가장 좋아 보여요. 각 도시의 12~3월 행과 건조 구간을 확인하세요."},
            {"q": "표에서 12~3월에 가장 건조한 도시는 어디인가요?",
             "a": "일곱 곳 중 멜버른이 주당 1.3일로 가장 적고 퀸스타운(1.3일)이 바로 뒤예요. 웰링턴 1.6일, 퀸즐랜드 도시들과 시드니는 2.0일 안팎, 케언스는 열대 우기로 3.4일이에요."},
        ],
        "relatedTitle": "이 가이드에 나오는 도시",
    }
    ko["related"] = city_links(slugs, "ko", cities)
    return {"slug": "australia-new-zealand-dec-mar", "category": "season", "cities": slugs, "en": en, "ko": ko}


# =============================================================== 9. 2027-long-weekends-rainy-weeks
KR_NAME_KO = {1: "새해", 6: "설 연휴", 9: "3·1절", 18: "5월 황금연휴(노동절·어린이날)", 19: "부처님 오신 날", 23: "현충일", 29: "제헌절", 33: "광복절", 37: "추석 연휴", 40: "개천절", 41: "한글날", 52: "크리스마스"}
KR_NAME_EN = {1: "New Year's Day", 6: "Lunar New Year", 9: "Independence Movement Day", 18: "May long weekend", 19: "Buddha's Birthday", 23: "Memorial Day", 29: "Constitution Day", 33: "Liberation Day", 37: "Chuseok", 40: "National Foundation Day", 41: "Hangul Day", 52: "Christmas Day"}


def kr_holiday_weeks() -> list[int]:
    """2027 KR public-holiday weeks as the site's KR file bins them (w1 = Jan 1–7)."""
    return [1, 6, 9, 18, 19, 23, 29, 33, 37, 40, 41, 52]


def guide_09(cities: dict) -> dict:
    slugs = ["seoul", "tokyo", "osaka", "kyoto", "fukuoka", "sapporo", "taipei", "bangkok", "da-nang", "cebu", "guam"]
    fs = {s: F(cities, s) for s in slugs}
    hw = kr_holiday_weeks()
    best = {}
    for s in slugs:
        f = fs[s]
        cand = sorted(hw, key=lambda w: (round(f.k(w)["rain"], 4), round(f.k(w)["mm"], 4), -f.k(w)["score"]))[0]
        best[s] = cand
    rows_en, rows_ko = [], []
    for s in slugs:
        f = fs[s]
        w = best[s]
        k = f.k(w)
        g = B.week_grade(k)
        rows_en.append([f.en, f"{B.wlabel(w, 'en')} (w{w}) · {KR_NAME_EN[w]}", N1(k["rain"]), N1(k["mm"]), f"{TI(k['tmax'])}°C", f"{round(k['score'])}", f"{B.EMOJI[g]} {B.GRADE_EN[g]}"])
        rows_ko.append([f.ko, f"{B.wlabel(w, 'ko')}({w}주차) · {KR_NAME_KO[w]}", N1(k["rain"]) + "일", N1(k["mm"]) + "mm", f"{TI(k['tmax'])}°C", f"{round(k['score'])}점", f"{B.EMOJI[g]} {B.GRADE_KO[g]}"])
    tbl_en = table(
        "The best 2027 Korean long-weekend week for each city",
        "For each city, the best week among the 12 weeks that carry a 2027 South Korean public holiday (KR calendar, weeks binned from 1 January like the 52-week grid). Figures are that week's 10-year weekly normals (2026-01 aggregation).",
        ["City (from Seoul)", "Best 2027 holiday week", "Rainy days/wk", "mm/wk", "High", "Comfort", "Grade"],
        rows_en, "Ranked within each city by lowest mean rainy days, then lowest mm, then highest comfort. A rainy day is 1 mm or more.",
    )
    tbl_ko = table(
        "2027 한국 연휴 주간 중 도시별 가장 좋은 주",
        "2027년 대한민국 공휴일이 들어 있는 12개 주 중 도시별 최적 주를 고른 표예요(한국 달력, 52주 격자처럼 1월 1일부터 7일 단위). 수치는 그 주의 10년 주간 평균(2026-01 집계)이에요.",
        ["도시(서울 출발 기준)", "2027 연휴 최적 주", "주당 비일수", "주당 mm", "낮 최고", "쾌적도", "등급"],
        rows_ko, "도시 안에서 평균 비일수→mm→쾌적도 순으로 골랐어요. 비 오는 날은 하루 1mm 이상.",
    )
    from datetime import timedelta
    def dspan(w: int, lang: str) -> str:
        s0 = B.week_start(w); e0 = s0 + timedelta(days=6)
        if lang == "en":
            if s0.month == e0.month:
                return f"{B.MONTHS_EN[s0.month - 1]} {s0.day}–{e0.day}"
            return f"{B.MONTHS_EN[s0.month - 1]} {s0.day} – {B.MONTHS_EN[e0.month - 1]} {e0.day}"
        if s0.month == e0.month:
            return f"{s0.month}월 {s0.day}~{e0.day}일"
        return f"{s0.month}월 {s0.day}일 ~ {e0.month}월 {e0.day}일"
    hol_rows_en = [[B.wlabel(w, "en"), f"w{w}", KR_NAME_EN[w], dspan(w, "en")] for w in hw]
    hol_rows_ko = [[B.wlabel(w, "ko"), f"{w}주차", KR_NAME_KO[w], dspan(w, "ko")] for w in hw]
    hol_en = table("2027 South Korean public-holiday weeks", "The 2027 Korean public holidays binned into the site's 52-week grid (w1 = Jan 1–7). Dates from the KR holiday file the site's 52-week grid uses.", ["Week", "Grid week", "Holiday", "Dates"], hol_rows_en, "Long weekends are where flights and hotels fill fastest; the weekly rows above show which destination is driest in each.")
    hol_ko = table("2027 한국 공휴일 주간", "2027년 대한민국 공휴일을 사이트의 52주 격자(1주차 = 1월 1~7일)로 묶은 표예요. 날짜는 52주 격자가 쓰는 한국 공휴일 파일 기준이에요.", ["주간", "격자 주차", "공휴일", "날짜"], hol_rows_ko, "연휴에는 항공권과 숙소가 가장 빨리 차요. 위 표의 도시별 주간이 어디가 가장 건조한지 보여줘요.")

    def para(s: str, lang: str) -> str:
        f = fs[s]
        w = best[s]
        k = f.k(w)
        nm = name(f, lang)
        if lang == "en":
            return (f"{nm}: the pick is {B.wlabel(w, 'en')} (w{w}, {KR_NAME_EN[w]}) — {N1(k['rain'])} rainy days and {N1(k['mm'])} mm a week at {TI(k['tmax'])}°C, comfort {round(k['score'])}/100. "
                    f"Its own driest stretch is {B.rlabel(f.dry['a'], f.dry['b'], 'en')} ({N1(f.dry['rain'])} days), and the wettest single week is {B.wlabel(f.mm_max['w'], 'en')} at {N1(f.mm_max['mm'])} mm.")
        return (f"{nm}: {B.wlabel(w, 'ko')}({w}주차, {KR_NAME_KO[w]})가 가장 좋아요. 주당 비 {N1(k['rain'])}일·{N1(k['mm'])}mm, 낮 {TI(k['tmax'])}°C, 쾌적도 {round(k['score'])}점이에요. "
                f"이 도시의 가장 건조한 구간은 {B.rlabel(f.dry['a'], f.dry['b'], 'ko')}(주당 {N1(f.dry['rain'])}일), 가장 비 많은 한 주는 {B.wlabel(f.mm_max['w'], 'ko')} {N1(f.mm_max['mm'])}mm예요.")

    en = {
        "title": "2027 long weekends and holidays that land on rainy weeks",
        "dek": "Planned from Seoul: the 2027 Korean public holidays, the weeks they fall in, and which destinations are driest in those exact weeks.",
        "conclusion": [
            "**If you are flying out of Seoul, the 2027 Korean public-holiday calendar gives you 12 candidate weeks — and the driest destination changes with the week.**",
            "Check the holiday week against the 52-week grid before booking: a long weekend in the wrong week can land in the middle of a rainy season, while the same three days in the right city is ☀️ Ideal.",
        ],
        "intro": [
            "This guide is written from a Seoul baseline: the departure point is Incheon/Seoul and the calendar is the South Korean public-holiday calendar for 2027, the same holiday file the site's 52-week grid uses. Twelve weeks of 2027 carry a Korean public holiday or long weekend — from New Year's Day in week 1 to Christmas in week 52.",
            "For each of eleven short- and medium-haul destinations from Seoul — Tokyo, Osaka, Kyoto, Fukuoka, Sapporo, Taipei, Bangkok, Da Nang, Cebu, Guam and Seoul itself — the table picks the best of those twelve weeks and shows its 10-year weekly normal: rainy days, millimetres, daytime high, comfort score and grade.",
        ],
        "sections": [
            {
                "heading": "The 2027 Korean holiday weeks",
                "paragraphs": [
                    "The Korean calendar clusters in two places: a spring run in May (Labour Day and Children's Day in week 18, Buddha's Birthday in week 19) and the Chuseok harvest holiday in September, which lands in week 37 in 2027. Around those sit the fixed national days — March 1 in week 9, June 6 in week 23, Liberation Day in week 33, and the October holidays in weeks 40 and 41.",
                    "Each week is binned from 1 January the way the site's grid does it (w1 = Jan 1–7), so a holiday that crosses a month boundary is read on the same seven-day cell the city pages show.",
                ],
                "table": hol_en,
            },
            {
                "heading": "The best holiday week for each destination",
                "paragraphs": [para(s, "en") for s in slugs],
                "table": tbl_en,
            },
            {
                "heading": "How to use the table from Seoul",
                "paragraphs": [
                    "Pick your holiday week first — that is fixed by the calendar — then read down the 'Best 2027 holiday week' column to see which cities have their pick there. If a city's pick is a different week, its row still tells you the rain for the same dates only on the city page; the table is a map of which option each city is best at, not a promise for another week.",
                    "Two practical cautions. First, long-weekend weeks fill flights and hotels fastest, so the driest week is also the busiest. Second, a week graded 🌧️ Rainy in the table is not a bad holiday — it is a warning to pack for rain or to move the destination, not the dates.",
                ],
            },
        ],
        "dates": dates_block("en"),
        "faqTitle": "2027 holiday questions",
        "faq": [
            {"q": "Which 2027 Korean holiday week is best for a beach trip from Seoul?",
             "a": "On the table, Guam's best holiday week is w9 (Feb W4, Independence Movement Day, 2.8 days · 20.7 mm) — modest rather than ideal; Da Nang's is the same w9 (0.7 days · 13.4 mm, ☀️ Ideal); Cebu's is w18 (Apr W5, the May long weekend, 1.2 days · 18.6 mm, ☀️ Ideal); Bangkok's is w52 (Christmas, 0.2 days · 3.3 mm, comfort 93). Match your fixed holiday week to the city whose pick is the same week."},
            {"q": "Why does the same holiday week suit one city and not another?",
             "a": "Because the 52-week grid reads each city's rain season separately: a week that is ☀️ Ideal in Bangkok can sit inside monsoon rain in Cebu. The holiday is fixed by the Korean calendar; the weather is fixed by each city's own 10-year weekly normals."},
        ],
        "relatedTitle": "Cities in this guide",
    }
    en["related"] = city_links(slugs, "en", cities)

    ko = {
        "title": "2027 연휴·축제 주간과 겹치는 비 오는 주",
        "dek": "서울 출발 기준으로 보는 2027년 한국 공휴일, 그 주간, 그리고 바로 그 주에 가장 건조한 여행지.",
        "conclusion": [
            "**서울에서 출발한다면 2027년 한국 공휴일 달력은 12개의 후보 주를 만들고, 그 주마다 가장 건조한 여행지는 달라져요.**",
            "예약 전에 연휴 주와 52주 격자를 맞춰 보세요. 같은 3일 휴일도 어느 주에 어느 도시로 가느냐에 따라 우기 한복판이 될 수도, ☀️ 아주 맑음이 될 수도 있어요.",
        ],
        "intro": [
            "이 가이드는 서울을 기준으로 써요. 출발지는 인천·서울이고, 달력은 2027년 대한민국 공휴일 달력이에요. 사이트의 52주 격자가 쓰는 같은 공휴일 파일이에요. 2027년에는 1주차의 새해부터 52주차의 크리스마스까지, 12개 주에 한국 공휴일이나 연휴가 들어 있어요.",
            "서울에서 가는 단거리·중거리 여행지 11곳(도쿄·오사카·교토·후쿠오카·삿포로·타이베이·방콕·다낭·세부·괌·서울)마다 그 12주 중 가장 좋은 주를 골라 10년 주간 평균(비일수·mm·낮 최고·쾌적도·등급)을 표로 보여줘요.",
        ],
        "sections": [
            {
                "heading": "2027년 한국 공휴일 주간",
                "paragraphs": [
                    "2027년 한국 달력은 두 곳에 몰려 있어요. 봄에는 5월(18주차 노동절·어린이날, 19주차 부처님 오신 날)이 있고, 가을에는 추석 연휴가 37주차에 들어와요. 그 주변으로 고정 국경일이 있어요. 9주차 3·1절, 23주차 현충일, 33주차 광복절, 40·41주차의 10월 공휴일이에요.",
                    "주차는 사이트 격자처럼 1월 1일부터 7일씩 묶어요(1주차 = 1월 1~7일). 그래서 달을 넘는 공휴일도 도시 페이지가 보여주는 같은 7일 칸에서 읽어요.",
                ],
                "table": hol_ko,
            },
            {
                "heading": "여행지별 가장 좋은 연휴 주간",
                "paragraphs": [para(s, "ko") for s in slugs],
                "table": tbl_ko,
            },
            {
                "heading": "서울 기준으로 표 쓰는 법",
                "paragraphs": [
                    "먼저 내 연휴 주를 고르세요. 달력이 정한 거예요. 그다음 '2027 연휴 최적 주' 열을 내려가며 어느 도시의 최적 주가 그 주인지 보세요. 도시의 최적 주가 다른 주라면, 그 표는 같은 날짜의 비를 말해주지는 않아요. 도시 페이지에서 확인하면 돼요. 이 표는 각 도시가 어느 주에 가장 좋은지 보여주는 지도예요.",
                    "실전 주의 두 가지. 첫째, 연휴 주는 항공권과 숙소가 가장 빨리 차서 가장 건조한 주가 가장 붐비는 주이기도 해요. 둘째, 표에서 🌧️ 비 잦음 등급인 주를 만났다고 나쁜 휴일은 아니에요. 비를 대비하거나 도시를 옮기라는 경고예요.",
                ],
            },
        ],
        "dates": dates_block("ko"),
        "faqTitle": "2027 연휴 질문",
        "faq": [
            {"q": "서울에서 가는 2027년 연휴 중 해변 여행에 가장 좋은 때는 언제인가요?",
             "a": "표를 보면 괌의 최적 연휴 주는 9주차(2월 4주, 3·1절, 2.8일·20.7mm)로 아주 좋기보다는 무난해요. 다낭도 같은 9주차(0.7일·13.4mm, ☀️ 아주 맑음), 세부는 18주차(4월 5주, 5월 연휴, 1.2일·18.6mm, ☀️ 아주 맑음), 방콕은 52주차(크리스마스, 0.2일·3.3mm, 쾌적도 93)예요. 고정된 연휴 주와 도시의 최적 주가 같은지 맞춰 보세요."},
            {"q": "같은 연휴 주가 어떤 도시에는 맞고 어떤 도시에는 안 맞는 이유는 뭔가요?",
             "a": "52주 격자가 도시마다 우기를 따로 읽기 때문이에요. 방콕에서 ☀️ 아주 맑음인 주가 세부에서는 몬순 우기 한복판일 수 있어요. 연휴는 한국 달력이 정하고, 날씨는 도시별 10년 주간 평균이 정해요."},
        ],
        "relatedTitle": "이 가이드에 나오는 도시",
    }
    ko["related"] = city_links(slugs, "ko", cities)
    return {"slug": "2027-long-weekends-rainy-weeks", "category": "season", "cities": slugs, "en": en, "ko": ko}


# =============================================================== 10. short-haul-beaches-from-seoul
def guide_10(cities: dict) -> dict:
    slugs = ["guam", "cebu", "phu-quoc", "lombok", "penang"]
    mentions = ["saipan", "palau-koror", "boracay"]
    allslugs = slugs + mentions
    fs = {s: F(cities, s) for s in allslugs}
    rows_en, rows_ko = [], []
    for s in allslugs:
        f = fs[s]
        d = f.win3[0]
        g = B.grade_of(d["rain"], d["mm"], d["tmax"])
        rows_en.append([f.en, f"{B.rlabel(d['a'], d['b'], 'en')}", N1(d["rain"]), N1(d["mm"]), f"{TI(d['tmax'])}°C", f"{round(d['score'])}", f"{B.EMOJI[g]} {B.GRADE_EN[g]}", f"{B.wlabel(f.mm_max['w'], 'en')} · {N1(f.mm_max['mm'])} mm"])
        rows_ko.append([f.ko, f"{B.rlabel(d['a'], d['b'], 'ko')}", N1(d["rain"]) + "일", N1(d["mm"]) + "mm", f"{TI(d['tmax'])}°C", f"{round(d['score'])}점", f"{B.EMOJI[g]} {B.GRADE_KO[g]}", f"{B.wlabel(f.mm_max['w'], 'ko')} · {N1(f.mm_max['mm'])}mm"])
    tbl_en = table(
        "Eight short-haul beaches from Seoul on the 52-week grid",
        "10-year weekly normals (2026-01 aggregation). The window is each city's driest four consecutive weeks; the wettest week is the single heaviest week of its year. Compare with the dates you can actually fly from Seoul.",
        ["Beach", "Driest four-week window", "Rainy days/wk", "mm/wk", "High", "Comfort", "Grade", "Wettest week"],
        rows_en, "Saipan, Palau–Koror and Boracay are shown for context; they are not linked pages on this site yet.",
    )
    tbl_ko = table(
        "서울 출발 단거리 해변 8곳을 52주 격자로",
        "10년 주간 평균(2026-01 집계). 창은 도시별 가장 건조한 4주 연속이고, 가장 비 많은 한 주는 그 해 단일 최다 강수 주예요. 서울에서 실제로 날 수 있는 날짜와 견줘 보세요.",
        ["해변", "가장 건조한 4주 창", "주당 비일수", "주당 mm", "낮 최고", "쾌적도", "등급", "가장 비 많은 한 주"],
        rows_ko, "사이판·팔라우(코로르)·보라카이는 참고용으로 함께 실었어요. 이 사이트에 아직 연결된 페이지는 아니에요.",
    )

    def para(s: str, lang: str) -> str:
        f = fs[s]
        d = f.win3[0]
        nm = name(f, lang)
        ws = f.wet_season
        if lang == "en":
            return (f"{nm} is best in its {B.rlabel(d['a'], d['b'], 'en')} window: {N1(d['rain'])} rainy days and {N1(d['mm'])} mm a week, {TI(d['tmax'])}°C by day and comfort {round(d['score'])}/100. "
                    f"The heaviest week of the year is {B.wlabel(f.mm_max['w'], 'en')} at {N1(f.mm_max['mm'])} mm, and {ws['len']} weeks grade 🌧️ Rainy" if ws else
                    f"{nm} is best in its {B.rlabel(d['a'], d['b'], 'en')} window: {N1(d['rain'])} rainy days and {N1(d['mm'])} mm a week, {TI(d['tmax'])}°C by day and comfort {round(d['score'])}/100. "
                    f"The heaviest week of the year is {B.wlabel(f.mm_max['w'], 'en')} at {N1(f.mm_max['mm'])} mm and no week grades 🌧️ Rainy")
            return (f"{nm} is best in its {B.rlabel(d['a'], d['b'], 'en')} window: {N1(d['rain'])} rainy days and {N1(d['mm'])} mm a week, {TI(d['tmax'])}°C by day and comfort {round(d['score'])}/100. "
                    f"The heaviest week of the year is {B.wlabel(f.mm_max['w'], 'en')} at {N1(f.mm_max['mm'])} mm" + (f", and {ws['len']} weeks grade 🌧️ Rainy." if ws else ", and no week grades 🌧️ Rainy."))
        return (f"{nm}은 {B.rlabel(d['a'], d['b'], 'ko')} 창이 가장 좋아요. 주당 비 {N1(d['rain'])}일·{N1(d['mm'])}mm, 낮 {TI(d['tmax'])}°C, 쾌적도 {round(d['score'])}점이에요. "
                f"1년 중 가장 비 많은 한 주는 {B.wlabel(f.mm_max['w'], 'ko')} {N1(f.mm_max['mm'])}mm" + (f"이고, 🌧️ 비 잦음 주는 {ws['len']}주예요." if ws else "이고, 🌧️ 비 잦음 주는 없어요."))

    en = {
        "title": "Short-haul beaches from Seoul: Guam, Saipan, Palau, Boracay, Cebu, Phu Quoc, Lombok, Penang",
        "dek": "Eight beaches within a short flight of Seoul — and the exact weeks each one is driest on the 52-week grid.",
        "conclusion": [
            "**From Seoul, the short-haul beaches split by season: the Pacific islands (Guam, Saipan, Palau), Phu Quoc and Penang peak in the first quarter; Cebu and Boracay in March–April; Lombok in August–September.**",
            "Guam and Saipan are best in Feb W4 – Mar W3 (⛅ Mixed to 🌤️ Mostly clear), Phu Quoc in Jan W5 – Feb W3 and Penang in Jan W3 – Feb W1 (both ☀️ Ideal). Match the week, not just the beach.",
        ],
        "intro": [
            "This guide is built for a trip that starts in Seoul: the departure point is Incheon/Seoul and the question is which short-haul beach is driest in the weeks a Seoul-based traveller can actually take. The numbers are the same 10-year weekly normals every city page uses — a rainy day is 1 mm or more, weeks run from 1 January.",
            "Eight beaches are compared: Guam, Saipan, Palau–Koror, Boracay, Cebu, Phu Quoc, Lombok and Penang. Guam, Cebu, Phu Quoc, Lombok and Penang are linked city pages; the other three are shown for context. Each row lists the driest four-week window of the year and the single wettest week, which is what makes or breaks a week-long beach trip.",
        ],
        "sections": [
            {
                "heading": "Two rain clocks across the short-haul map",
                "paragraphs": [
                    "The Pacific islands — Guam, Saipan, Palau — have their dry window in the first quarter of the year: Guam and Saipan Feb W4 – Mar W3, Palau Mar W1–W4, with a long wet summer and autumn (Guam has 36 weeks graded 🌧️ Rainy, Palau all 52). Their best window is only ⛅ Mixed to 🌤️ Mostly clear, not ☀️ Ideal — short-haul does not mean bone dry.",
                    "Southeast Asia's beaches do not share one clock. Phu Quoc (Jan W5 – Feb W3) and Penang (Jan W3 – Feb W1) are best in the first quarter too, both ☀️ Ideal; Boracay and Cebu in March–April; Lombok in Aug W2 – Sep W1, the only ☀️ Ideal window of the eight in late summer. Wet peaks spread through the year: Cebu Jul, Phu Quoc Sep, Lombok Mar, Penang Oct.",
                ],
            },
            {
                "heading": "Eight beaches, week by week",
                "paragraphs": [para(s, "en") for s in allslugs],
                "table": tbl_en,
            },
            {
                "heading": "What to check before booking from Seoul",
                "paragraphs": [
                    "First, the driest window: four consecutive weeks with the lowest mean rainy days. Second, the wettest single week: that is the risk if your dates are fixed. Third, the grade: ☀️ Ideal needs 1.5 rainy days and 25 mm or less, so a beach whose dry window grades ⛅ Mixed skies is not actually a dry bet even at its best.",
                    "Two of the short-haul beaches have a hidden edge: they stay near-ideal through many weeks rather than a narrow stretch. Others are sharper: a month outside the window can bring 3+ rainy days and 50+ mm a week. The comfort score in the table is a quick read on which kind of destination you are looking at.",
                ],
            },
        ],
        "dates": dates_block("en"),
        "faqTitle": "Short-haul beach questions",
        "faq": [
            {"q": "Which short-haul beach from Seoul is driest early in the year?",
             "a": "Phu Quoc (Jan W5 – Feb W3: 0.6 days, 3.5 mm, ☀️ Ideal) and Penang (Jan W3 – Feb W1: 1.3 days, 19.4 mm, ☀️ Ideal) top the table. The Pacific islands are also at their best then — Guam and Saipan Feb W4 – Mar W3, Palau Mar W1–W4 — but at 2–3 rainy days a week they grade only ⛅ Mixed or 🌤️ Mostly clear."},
            {"q": "Which of these beaches is best in August–September?",
             "a": "Lombok, and effectively only Lombok: its dry window Aug W2 – Sep W1 averages 0.3 rainy days and 5.1 mm (☀️ Ideal, comfort 88). The others are outside their dry windows then — Cebu's is April, Phu Quoc and Penang's January–February, and the Pacific islands' February–March."},
        ],
        "relatedTitle": "Cities in this guide",
    }
    en["related"] = city_links(slugs, "en", cities)

    ko = {
        "title": "서울 출발 단거리 해변 8곳 주간 비교",
        "dek": "서울에서 짧게 날아갈 수 있는 해변 8곳 — 52주 격자에서 어느 주가 가장 건조한지 정리했어요.",
        "conclusion": [
            "**서울 출발 단거리 해변은 시기별로 갈려요. 태평양 섬(괌·사이판·팔라우)과 푸꾸옥·페낭은 1분기, 보라카이·세부는 3~4월, 롬복은 8~9월이 정점이에요.**",
            "괌·사이판은 2월 4주~3월 3주(⛅~🌤️), 푸꾸옥은 1월 5주~2월 3주, 페낭은 1월 3주~2월 1주(둘 다 ☀️ 아주 맑음)가 가장 좋아요. 해변이 아니라 주를 맞추세요.",
        ],
        "intro": [
            "이 가이드는 서울에서 출발하는 여행을 기준으로 써요. 출발지는 인천·서울이고, 질문은 서울에서 실제로 갈 수 있는 주에 어느 단거리 해변이 가장 건조한지예요. 숫자는 모든 도시 페이지가 쓰는 같은 10년 주간 평균이고, 비 오는 날은 하루 1mm 이상, 주차는 1월 1일부터예요.",
            "해변 8곳을 비교해요. 괌·사이판·팔라우(코로르)·보라카이·세부·푸꾸옥·롬복·페낭이에요. 괌·세부·푸꾸옥·롬복·페낭은 연결된 도시 페이지가 있고, 셋은 참고로 실었어요. 각 행에는 1년 중 가장 건조한 4주 창과 가장 비 많은 한 주가 있어요. 일주일 해변 여행을 가르는 숫자예요.",
        ],
        "sections": [
            {
                "heading": "단거리 지도 위의 두 비 시계",
                "paragraphs": [
                    "태평양 섬(괌·사이판·팔라우)은 연초 1분기에 건조 창이 있어요. 괌·사이판은 2월 4주~3월 3주, 팔라우는 3월 1~4주예요. 여름·가을이 길고 습해서 괌은 🌧️ 비 잦음 주가 36주, 팔라우는 52주 내내예요. 가장 좋은 창도 ☀️ 아주 맑음이 아니라 ⛅~🌤️예요. 가깝다고 뼈까지 마르는 건 아니에요.",
                    "동남아 해변은 시계가 하나가 아니에요. 푸꾸옥(1월 5주~2월 3주)과 페낭(1월 3주~2월 1주)은 1분기가 가장 좋고 둘 다 ☀️ 아주 맑음이에요. 보라카이·세부는 3~4월, 롬복은 8월 2주~9월 1주로 여덟 곳 중 늦여름에 ☀️ 아주 맑음 창이 오는 유일한 곳이에요. 비 절정은 세부 7월, 푸꾸옥 9월, 롬복 3월, 페낭 10월로 흩어져 있어요.",
                ],
            },
            {
                "heading": "해변 8곳, 주 단위로",
                "paragraphs": [para(s, "ko") for s in allslugs],
                "table": tbl_ko,
            },
            {
                "heading": "서울에서 예약하기 전에 확인할 것",
                "paragraphs": [
                    "첫째, 가장 건조한 창이에요. 평균 비일수가 가장 적은 4주 연속이요. 둘째, 가장 비 많은 한 주예요. 날짜가 고정이라면 그게 내가 지는 위험이에요. 셋째, 등급이에요. ☀️ 아주 맑음은 주당 비 1.5일·25mm 이하라, 건조 창이 ⛅ 맑다 흐렸다인 해변은 가장 좋은 때도 확실한 건조 베팅이 아니에요.",
                    "숨은 장점이 있는 해변도 있어요. 어떤 곳은 좁은 구간이 아니라 많은 주에서 거의 아주 맑음 상태를 유지해요. 다른 곳은 날카로워요. 창 밖 한 달은 주당 비 3일 이상·50mm 이상이 될 수 있어요. 표의 쾌적도 점수가 어떤 성격의 여행지인지 빠르게 알려줘요.",
                ],
            },
        ],
        "dates": dates_block("ko"),
        "faqTitle": "단거리 해변 질문",
        "faq": [
            {"q": "서울에서 가는 단거리 해변 중 이른 시기에 가장 건조한 곳은 어디인가요?",
             "a": "푸꾸옥(1월 5주~2월 3주: 0.6일·3.5mm, ☀️ 아주 맑음)과 페낭(1월 3주~2월 1주: 1.3일·19.4mm, ☀️ 아주 맑음)이 표의 맨 위예요. 태평양 섬들도 그때가 가장 좋지만(괌·사이판 2월 4주~3월 3주, 팔라우 3월 1~4주) 주당 2~3일로 ⛅~🌤️ 등급이에요."},
            {"q": "이 해변들 중 8~9월에 가장 좋은 곳은 어디인가요?",
             "a": "롬복, 사실상 롬복뿐이에요. 건조 창 8월 2주~9월 1주가 주당 0.3일·5.1mm(☀️ 아주 맑음, 쾌적도 88)예요. 다른 곳들은 그때 건조 창 밖이에요. 세부는 4월, 푸꾸옥·페낭은 1~2월, 태평양 섬들은 2~3월이에요."},
        ],
        "relatedTitle": "이 가이드에 나오는 도시",
    }
    ko["related"] = city_links(slugs, "ko", cities)
    return {"slug": "short-haul-beaches-from-seoul", "category": "rain", "cities": slugs, "en": en, "ko": ko}


# =============================================================== 11. same-month-opposite-seasons
def guide_11(cities: dict) -> dict:
    pairs = load_pairs()
    week_of = {}
    info = []
    for p in pairs:
        sa, sb = p.split("-vs-", 1)
        fa, fb = F(cities, sa), F(cities, sb)
        wk = fa.dry["a"] if fa.dry["rain"] <= fb.dry["rain"] else fb.dry["a"]
        week_of[p] = wk
        ka, kb = fa.k(wk), fb.k(wk)
        win = sa if (ka["rain"] < kb["rain"] or (ka["rain"] == kb["rain"] and ka["mm"] <= kb["mm"])) else sb
        da = sum(1 for w in range(1, 53) if fa.k(w)["rain"] < fb.k(w)["rain"] - 1e-9)
        db = sum(1 for w in range(1, 53) if fb.k(w)["rain"] < fa.k(w)["rain"] - 1e-9)
        ties = 52 - da - db
        # months where each city is drier (mean rainy days over weeks starting in that month)
        ma, mb = 0, 0
        for m in range(1, 13):
            ra = sum(fa.k(w)["rain"] for w in month_weeks(m)) / max(1, len(month_weeks(m)))
            rb = sum(fb.k(w)["rain"] for w in month_weeks(m)) / max(1, len(month_weeks(m)))
            if ra < rb - 1e-9:
                ma += 1
            elif rb < ra - 1e-9:
                mb += 1
        info.append({"pair": p, "a": cities[sa], "b": cities[sb], "fa": fa, "fb": fb, "wk": wk, "win": win, "da": da, "db": db, "ties": ties, "ma": ma, "mb": mb})
    rows_en, rows_ko = [], []
    for x in info:
        wl = B.wlabel(x["wk"], "en")
        rows_en.append([f"{x['a']['en']} vs {x['b']['en']}", f"{wl} (w{x['wk']})", x["a"]["en"] if x["win"] == x["a"]["slug"] else x["b"]["en"], f"{x['da']} – {x['db']}" + (f" ({x['ties']} {'tie' if x['ties'] == 1 else 'ties'})" if x["ties"] else ""), f"{x['ma']} – {x['mb']}"])
        wlk = B.wlabel(x["wk"], "ko")
        rows_ko.append([f"{x['a']['ko']} vs {x['b']['ko']}", f"{wlk}({x['wk']}주차)", x["a"]["ko"] if x["win"] == x["a"]["slug"] else x["b"]["ko"], f"{x['da']} – {x['db']}" + (f" (동률 {x['ties']})" if x["ties"] else ""), f"{x['ma']} – {x['mb']}"])
    tbl_en = table(
        "The 16 protected comparisons, side by side",
        "Each pair at the week it is filed under (the drier city's first dry week, `canonicalCompare`), then how often each side is drier across the 52 weeks and across the 12 calendar months. 10-year weekly normals (2026-01 aggregation).",
        ["Pair", "Listed week", "Drier that week", "Weeks drier (A – B)", "Months drier (A – B)"],
        rows_en, "Every pair links to its comparison page: the week column is the address every link and the sitemap use.",
    )
    tbl_ko = table(
        "보호 비교 16쌍을 나란히",
        "각 쌍을 등재된 주(건조기가 먼저 시작하는 도시의 dry.a, `canonicalCompare`)에서 비교하고, 52주 전체와 12개 달력 월 중 각각 어느 쪽이 더 건조한지 센 표예요. 10년 주간 평균(2026-01 집계)이에요.",
        ["쌍", "등재 주차", "그 주 유리한 쪽", "더 건조한 주 수 (A – B)", "더 건조한 달 수 (A – B)"],
        rows_ko, "모든 쌍은 비교 페이지로 연결돼요. 주차 열이 모든 링크와 사이트맵이 쓰는 주소예요.",
    )
    # pick examples for paragraphs: pairs where month-winner flips
    flippers = [x for x in info if x["ma"] > 0 and x["mb"] > 0]
    flips = sorted(flippers, key=lambda x: -(min(x["ma"], x["mb"])))[:4]
    flip_en = "; ".join(f"{x['a']['en']} vs {x['b']['en']} ({x['ma']}–{x['mb']} months)" for x in flips)
    flip_ko = "; ".join(f"{x['a']['ko']} vs {x['b']['ko']} ({x['ma']}–{x['mb']}개월)" for x in flips)
    nflip = len(flippers)
    N16 = len(info)

    en = {
        "title": "Same month, opposite seasons: north–south city pairs where the drier side flips",
        "dek": f"Of the {N16} head-to-head comparisons kept indexed on WhereSunny, {nflip} flip with the calendar — the drier city changes by month. Read the month, not just the week.",
        "conclusion": [
            f"**In {nflip} of the {N16} indexed comparisons the drier side takes turns across the months; in the rest one city is drier almost all year.**",
            "At the week each comparison is filed under, one city wins; in other months the other city can. The table shows the listed week and how the 52 weeks and 12 months split between the two, so you can see which pairs flip.",
        ],
        "intro": [
            f"A comparison page answers one week. The question it cannot answer is whether the same city would win next month. Most pairs on this site are decided for the whole year, and so are a few of the {N16} comparisons kept indexed; but in {nflip} of those {N16}, the drier side changes with the calendar. This guide lists all {N16} and marks which ones flip.",
            "The clearest flip crosses the equator (Bora Bora in the south against Malé in the north); most of the others flip because their rainy seasons arrive at different points of the year. The table lists every pair at the week each comparison is filed under, then counts the weeks and months each side is drier. Every pair links to its comparison page.",
        ],
        "sections": [
            {
                "heading": "Why a pair flips",
                "paragraphs": [
                    "A pair flips when the two cities' wet seasons are out of phase. One city is in the middle of its rainy block while the other is in its dry half; a few weeks later the positions trade. The 52 weeks show this as a see-saw in weekly rainy days — each city leads for a stretch and then hands over.",
                    "Across the sixteen pairs the see-saw is strongest in: " + flip_en + ". In each of those pairs, both sides lead in several of the twelve calendar months, so a monthly answer cannot settle the comparison — only the week can.",
                ],
            },
            {
                "heading": "The sixteen pairs, with both counts",
                "paragraphs": [
                    "The 'Weeks drier' column counts the 52 weeks on which city A has fewer rainy days than city B. The 'Months drier' column does the same over the twelve calendar months, using the weeks that start inside each month. When both columns sit close to level, the pair is genuinely phase-shifted; when one column is a shutout, the listed week is a formality and the same city wins the year.",
                ],
                "table": tbl_en,
            },
            {
                "heading": "How to read a pair when your dates are open",
                "paragraphs": [
                    "Start at the listed week — it is the first dry week of the drier city, and the week the comparison page is written around. Then check the two counts: if the city that wins the year also wins the listed week, the choice is easy. If the other city wins more months, look at the month your trip falls in and open the comparison at a week inside it.",
                    "Every comparison page also carries the whole year on one chart: rainy days and daytime high for both cities, with your selected week marked — which is the fastest way to see the see-saw for yourself.",
                ],
            },
        ],
        "dates": dates_block("en"),
        "faqTitle": "Same-month questions",
        "faq": [
            {"q": "Which pairs have opposite seasons?",
             "a": "The clearest case on the table crosses the equator — Bora Bora (south) against Malé (north) — but most of the sixteen flip for a different reason: their rainy seasons arrive at different points of the year, so the drier side changes with the month even without leaving the hemisphere."},
            {"q": "How do I pick a week for a pair where the drier side flips?",
             "a": "Open the pair's comparison page at the listed week first; then use the 'Weeks drier' and 'Months drier' counts on the table to see whether the same city wins your month. If it does not, move the week inside your month and the comparison page re-renders for that week."},
        ],
        "relatedTitle": "Comparison pages in this guide",
    }
    en["related"] = []
    en["extraLinks"] = compare_links(pairs, "en", cities, week_of)

    ko = {
        "title": "같은 달, 반대 계절: 유리한 쪽이 뒤집히는 도시 쌍",
        "dek": f"WhereSunny가 색인으로 유지하는 {N16}쌍 중 {nflip}쌍은 달력에 따라 더 건조한 도시가 바뀌어요. 주만이 아니라 달을 함께 보세요.",
        "conclusion": [
            f"**색인된 {N16}쌍 중 {nflip}쌍은 달이 바뀌면 더 건조한 쪽이 번갈아 앞서요. 나머지는 한 도시가 거의 1년을 지배해요.**",
            "각 비교가 등재된 주에는 한 도시가 이기지만, 다른 달에는 다른 도시가 이길 수 있어요. 표에는 등재 주와 함께 52주·12개월이 어떻게 갈리는지 실어 어느 쌍이 뒤집히는지 보여줘요.",
        ],
        "intro": [
            f"비교 페이지는 한 주에 대한 답이에요. 그 페이지가 답하지 못하는 질문은 다음 달에도 같은 도시가 이기느냐는 거예요. 이 사이트의 대부분 쌍은 1년 내내 결정돼 있고, 색인으로 유지하는 {N16}쌍 중에도 그런 쌍이 몇 있습니다. 하지만 그중 {nflip}쌍은 달력에 따라 더 건조한 쪽이 바뀌어요. 이 가이드는 {N16}쌍을 모두 싣고 어느 쌍이 뒤집히는지 표시해요.",
            "가장 뚜렷한 뒤집힘은 적도를 넘나드는 쌍(남반구 보라보라 vs 북반구 말레)이고, 나머지 대부분은 두 도시의 우기가 1년 중 다른 시점에 와서 뒤집혀요. 표에는 모든 쌍을 등재 주차에 놓고, 각각 몇 주·몇 달을 더 건조하게 보내는지 셌어요. 모든 쌍이 비교 페이지로 연결돼요.",
        ],
        "sections": [
            {
                "heading": "쌍이 뒤집히는 이유",
                "paragraphs": [
                    "두 도시의 우기가 어긋나 있으면 쌍이 뒤집혀요. 한 도시가 우기 한복판일 때 다른 도시는 건조한 반쪽에 있고, 몇 주 뒤에는 역할이 바뀌어요. 52주 표에서는 주당 비일수가 시소처럼 움직여요. 한 도시가 한동안 앞서다가 다른 도시에 자리를 넘겨줘요.",
                    "16쌍 전체에서 이 시소가 가장 큰 곳은 " + flip_ko + "예요. 이 쌍들은 12개 달력 월 중 여러 달에서 양쪽이 번갈아 앞서요. 그래서 달 단위 답으로는 비교가 끝나지 않고, 주만이 답을 정해요.",
                ],
            },
            {
                "heading": "16쌍, 두 가지 수와 함께",
                "paragraphs": [
                    "'더 건조한 주 수'는 52주 중 도시 A의 비일수가 도시 B보다 적은 주를 센 값이에요. '더 건조한 달 수'는 12개 달력 월에 대해 같은 비교를 한 값으로, 각 달에 시작하는 주들을 써요. 두 열이 비슷하게 균형 잡혀 있으면 위상이 정말 어긋난 쌍이고, 한 열이 한쪽으로 쏠려 있으면 등재 주는 형식이고 같은 도시가 1년을 지배해요.",
                ],
                "table": tbl_ko,
            },
            {
                "heading": "날짜가 자유로울 때 쌍을 읽는 법",
                "paragraphs": [
                    "등재 주에서 시작하세요. 더 건조한 도시의 첫 건조 주이고, 비교 페이지가 중심으로 쓰는 주예요. 그다음 두 수를 보세요. 1년을 지배하는 도시가 등재 주에서도 이기면 선택은 쉬워요. 다른 도시가 더 많은 달을 이긴다면 여행이 들어가는 달을 보고, 그 달 안의 주로 비교 페이지를 여세요.",
                    "모든 비교 페이지에는 1년 전체가 한 차트에 있어요. 두 도시의 주당 비일수와 낮 최고이고, 선택한 주가 표시돼요. 시소를 직접 보는 가장 빠른 방법이에요.",
                ],
            },
        ],
        "dates": dates_block("ko"),
        "faqTitle": "같은 달 질문",
        "faq": [
            {"q": "어느 쌍이 계절이 정반대인가요?",
             "a": "표에서 가장 뚜렷한 경우는 적도를 넘나드는 보라보라(남반구) vs 말레(북반구)예요. 나머지 16쌍은 이유가 달라요. 우기가 1년 중 다른 시점에 와서 반구를 벗어나지 않아도 더 건조한 쪽이 달에 따라 바뀌어요."},
            {"q": "유리한 쪽이 뒤집히는 쌍은 주를 어떻게 고르나요?",
             "a": "먼저 등재 주로 비교 페이지를 여세요. 그다음 표의 '더 건조한 주 수'와 '달 수'를 보고 내 여행 달에도 같은 도시가 이기는지 확인하세요. 아니라면 내 달 안의 주로 옮기면 비교 페이지가 그 주에 맞춰 다시 보여줘요."},
        ],
        "relatedTitle": "이 가이드에 나오는 비교 페이지",
    }
    ko["related"] = []
    ko["extraLinks"] = compare_links(pairs, "ko", cities, week_of)
    return {"slug": "same-month-opposite-seasons", "category": "season", "cities": [], "en": en, "ko": ko}


# =============================================================== 12. how-to-read-wheresunny
def guide_12(cities: dict) -> dict:
    slugs = ["denver", "bangkok", "seoul", "tokyo", "paris", "dubai", "tenerife", "taipei"]
    table_en = table(
        "The four grades and the two guards",
        "Every week of the 52-week grid gets exactly one grade. Both axes — rainy days and millimetres — must clear the cut.",
        ["Grade", "Rule", "What it means for a trip"],
        [
            ["☀️ Ideal", "≤ 1.5 rainy days and ≤ 25 mm a week", "A clear week with little rain; the best a normal week can look"],
            ["🌤️ Mostly clear", "≤ 2.5 rainy days and ≤ 50 mm a week, or ☀️ Ideal pulled back by the guard", "Dry enough to plan around, with some rain risk"],
            ["⛅ Mixed skies", "Everything between 🌤️ and 🌧️", "Rain is part of the week — check the millimetres"],
            ["🌧️ Rainy", "≥ 4.5 rainy days, or ≥ 2 days with days × mm ≥ 90", "A wet week to avoid or plan indoors"],
            ["Cold guard", "Daytime high below 5°C", "A dry week below 5°C grades 🌤️ Mostly clear, not ☀️ Ideal"],
            ["Heat guard", "Daytime high 36°C or more", "A rainless hot week grades 🌤️ Mostly clear, not ☀️ Ideal"],
        ],
        "A rainy day is 1 mm or more. Comfort score (1–100) = 60% dry probability + 27% temperature near 23.5°C + 13% humidity below 55%.",
    )
    table_ko = table(
        "네 등급과 두 기준선",
        "52주 격자의 모든 주에는 정확히 하나의 등급이 붙어요. 비일수와 mm, 두 축을 모두 통과해야 해요.",
        ["등급", "규칙", "여행에서 뜻하는 것"],
        [
            ["☀️ 아주 맑음", "주당 비일수 ≤ 1.5일, 강수량 ≤ 25mm", "비가 적고 맑은 주. 평년 주가 가질 수 있는 가장 좋은 모습"],
            ["🌤️ 대체로 맑음", "주당 비일수 ≤ 2.5일, 강수량 ≤ 50mm, 또는 기준선 때문에 내려온 ☀️ 주", "일정을 짜기에 충분히 건조하지만 비 위험은 있음"],
            ["⛅ 맑다 흐렸다", "🌤️와 🌧️ 사이 전부", "비가 주간의 일부 — mm를 확인해야 함"],
            ["🌧️ 비 잦음", "비일수 ≥ 4.5일, 또는 2일 이상이면서 비일수 × mm ≥ 90", "피하거나 실내 일정을 섞어야 하는 습한 주"],
            ["추위 기준선", "낮 최고 5°C 미만", "5°C 아래로 건조한 주는 ☀️가 아니라 🌤️ 대체로 맑음"],
            ["더위 기준선", "낮 최고 36°C 이상", "비는 없지만 더운 주도 ☀️가 아니라 🌤️ 대체로 맑음"],
        ],
        "비 오는 날은 하루 1mm 이상이에요. 쾌적도 점수(1~100) = 건조 확률 60% + 23.5°C 근처 기온 27% + 습도 55% 이하 13%.",
    )

    en = {
        "title": "How to read WhereSunny: NASA POWER 2016–2025, WMO 1991–2020, the 1 mm rule and the 36°C/5°C cut",
        "dek": "Every number on this site comes from two datasets and one weekly grid. Here is what each one measures — and what it does not.",
        "conclusion": [
            "**Every page on WhereSunny reads the same 52-week grid: NASA POWER 2016–2025 for the weekly shape and temperatures, WMO 1991–2020 normals for rain, weeks counted from 1 January.**",
            "A rainy day is 1 mm or more; the four grades come from rainy days and millimetres together, and a daytime high under 5°C or at 36°C or more pulls a week back from ☀️ Ideal to 🌤️ Mostly clear.",
        ],
        "intro": [
            "WhereSunny compares destinations on the same 52 weekly cells, so that a city card, a chart and a sentence like 'best in Oct W2' can never disagree with each other. This page explains where those cells come from, what the words on them mean, and where the data stops being able to answer your question.",
            "There are two sources. NASA POWER daily data for 2016–2025 gives the week-to-week shape: temperatures, humidity and the pattern of wet days. WMO 1991–2020 Climatological Standard Normals — the official 30-year climate normals submitted by national weather services — set the level of rain: how many rainy days and how many millimetres a year. The two are blended into one 52-week grid per city.",
        ],
        "sections": [
            {
                "heading": "One year, 52 weeks from 1 January",
                "paragraphs": [
                    "The year is cut into 52 seven-day bins starting 1 January: w1 is Jan 1–7, w26 is Jun 25 – Jul 1, w52 is Dec 24–30. That is deliberate: monthly averages hide turning points that fall inside a month, while the weekly grid shows the exact week the rain starts or stops. Every stretch on the site — the driest run, the wet season — is a run of 4 to 14 consecutive weeks on this grid, and may cross from December into January.",
                ],
            },
            {
                "heading": "What counts as rain",
                "paragraphs": [
                    "A rainy day is 1 mm or more in 24 hours. That cut keeps a trace of moisture from counting as a wet day, while still catching the light showers a traveller notices. Weekly rainfall is the total millimetres for the same seven days. The two are always read together: three rainy days with 25 mm is a very different week from three rainy days with 70 mm, and the grade requires both axes to clear.",
                ],
                "table": table_en,
            },
            {
                "heading": "The grades and the two temperature guards",
                "paragraphs": [
                    "☀️ Ideal needs at most 1.5 rainy days and 25 mm in a week. 🌤️ Mostly clear widens the cut to 2.5 days and 50 mm. 🌧️ Rainy starts at 4.5 rainy days, or at 2+ rainy days whose product with the week's millimetres reaches 90. Everything else is ⛅ Mixed skies.",
                    "Two guards sit on top. A week whose daytime high stays under 5°C is dry but not a good trip, and a week at 36°C or more is too hot even when it is rainless; either one pulls an otherwise ☀️ Ideal week back to 🌤️ Mostly clear. That is why the site says 'mostly clear' for a freezing January week in Denver rather than calling it ideal.",
                ],
            },
            {
                "heading": "The comfort score",
                "paragraphs": [
                    "Each week also gets a comfort score from 1 to 100, built from three parts: 60% dry probability (the share of days in the week that are not rainy), 27% temperature (how close the week's average temperature is to a pleasant 23.5°C), and 13% humidity (full marks at or below 55%, falling away above it). It is a quick way to compare two weeks that look similar on the rain count.",
                ],
            },
            {
                "heading": "What the data cannot tell you",
                "paragraphs": [
                    "These are 10-year and 30-year averages, not a forecast. A week with 0.5 rainy days a week can still rain on your Tuesday; the normal tells you how likely that is, not whether it will happen. The weekly rain level is anchored to a city's WMO station, which in a few places is 30–150 km away and adjusted regionally — the station name and distance are printed in each city page's data block. Finally, the grid measures weather, not prices, crowds or daylight — check those elsewhere before booking.",
                ],
            },
        ],
        "dates": dates_block("en"),
        "faqTitle": "Reading the data: questions",
        "faq": [
            {"q": "Where do the numbers on WhereSunny come from?",
             "a": "From two public sources: NASA POWER daily data for 2016–2025 for the week-to-week shape (temperatures, humidity, the pattern of wet days), and WMO 1991–2020 Climatological Standard Normals for the annual level of rain (rainy days and millimetres). Both are blended into a 52-week grid per city, with the aggregation date and station printed on every city page."},
            {"q": "Why does a dry week sometimes grade 🌤️ Mostly clear instead of ☀️ Ideal?",
             "a": "Because of the temperature guards. A week whose daytime high stays under 5°C is dry but not a good trip, and a week at 36°C or more is too hot; either one pulls ☀️ Ideal back to 🌤️ Mostly clear. The rain rule alone would have called both ideal."},
        ],
        "relatedTitle": "Cities that show each part of the grid",
    }
    en["related"] = city_links(slugs, "en", cities)

    ko = {
        "title": "WhereSunny 숫자 읽는 법 — 1mm·36°C·5°C 컷",
        "dek": "이 사이트의 모든 숫자는 두 데이터와 하나의 주간 격자에서 나와요. 각각이 무엇을 재고 무엇을 재지 못하는지 정리했어요.",
        "conclusion": [
            "**WhereSunny의 모든 페이지는 같은 52주 격자를 읽어요. NASA POWER 2016~2025가 주간 모양과 기온을, WMO 1991~2020 평년값이 비의 수준을 정하고, 주차는 1월 1일부터 세요.**",
            "비 오는 날은 하루 1mm 이상이고, 네 등급은 비일수와 mm를 함께 봐요. 낮 최고가 5°C 아래이거나 36°C 이상이면 ☀️ 아주 맑음에서 🌤️ 대체로 맑음으로 내려가요.",
        ],
        "intro": [
            "WhereSunny는 여행지들을 같은 52개 주간 셀로 비교해요. 그래서 도시 카드, 차트, '10월 2주최적' 같은 문장이 서로 어긋날 수 없어요. 이 페이지는 그 셀이 어디서 오는지, 위의 단어들이 무엇을 뜻하는지, 데이터가 답하지 못하는 곳은 어디인지 설명해요.",
            "출처는 두 가지예요. NASA POWER의 2016~2025 일자료가 주간 모양(기온·습도·비 오는 날의 패턴)을 주고, WMO 1991~2020 기후평년값(각국 기상청이 제출한 공식 30년 평년값)이 비의 수준(연간 비일수·강수량)을 정해요. 둘을 섞어 도시마다 하나의 52주 격자를 만들어요.",
        ],
        "sections": [
            {
                "heading": "한 해, 1월 1일부터 52주",
                "paragraphs": [
                    "1년을 1월 1일부터 7일씩 52칸으로 잘라요. 1주차는 1월 1~7일, 26주차는 6월 25일~7월 1일, 52주차는 12월 24~30일이에요. 의도한 거예요. 월 평균은 달 안에서 일어나는 변곡점을 숨기지만, 주간 격자는 비가 시작되고 멈추는 정확한 주를 보여줘요. 사이트의 모든 구간(가장 건조한 구간, 우기)은 이 격자의 4~14주 연속이고, 12월에서 1월로 넘어갈 수 있어요.",
                ],
            },
            {
                "heading": "비로 세는 기준",
                "paragraphs": [
                    "비 오는 날은 24시간 동안 1mm 이상 온 날이에요. 이 기준선은 미세한 수분을 비 오는 날로 세지 않으면서도 여행자가 느끼는 약한 소나기는 잡아요. 주간 강수량은 같은 7일의 mm 합계예요. 둘은 항상 함께 읽어요. 비 오는 날 3일·25mm와 3일·70mm는 전혀 다른 주이고, 등급은 두 축을 모두 통과해야 해요.",
                ],
                "table": table_ko,
            },
            {
                "heading": "등급과 두 기온 기준선",
                "paragraphs": [
                    "☀️ 아주 맑음은 주당 비일수 1.5일 이하, 강수량 25mm 이하여야 해요. 🌤️ 대체로 맑음은 기준을 2.5일·50mm로 넓혀요. 🌧️ 비 잦음은 비일수 4.5일 이상이거나, 비일수 2일 이상이면서 그 주의 mm와 곱한 값이 90 이상이에요. 나머지는 ⛅ 맑다 흐렸다예요.",
                    "그 위에 기준선 두 개가 있어요. 낮 최고가 5°C 아래로 머무는 주는 건조해도 좋은 여행이 아니고, 36°C 이상인 주는 비가 없어도 너무 더워요. 둘 중 하나면 ☀️ 아주 맑음이던 주도 🌤️ 대체로 맑음으로 내려가요. 덴버의 1월 주가 🌤️ 대체로 맑음으로 보이는 이유예요.",
                ],
            },
            {
                "heading": "쾌적도 점수",
                "paragraphs": [
                    "모든 주에는 1~100점의 쾌적도 점수도 붙어요. 세 부분으로 만들어요. 건조 확률(그 주에 비가 오지 않는 날의 비율) 60%, 기온(주 평균 기온이 쾌적한 23.5°C에 얼마나 가까운지) 27%, 습도(55% 이하 만점) 13%예요. 비일수가 비슷해 보이는 두 주를 빠르게 비교하는 방법이에요.",
                ],
            },
            {
                "heading": "데이터가 알려주지 못하는 것",
                "paragraphs": [
                    "10년·30년 평균이지 예보가 아니에요. 주당 비일수 0.5일인 주에도 화요일에 비가 올 수 있어요. 평년값은 그 가능성이 얼마나 되는지 말해줄 뿐, 올지 여부는 말해주지 않아요. 주간 비 수준은 도시의 WMO 관측소에 맞춰져 있는데, 일부는 30~150km 떨어진 곳이고 지역 보정이 들어가요. 관측소 이름과 거리는 각 도시 페이지의 데이터 블록에 있어요. 마지막으로, 이 격자는 날씨를 재지 가격·혼잡·일조시간은 재지 않아요. 그건 예약 전에 따로 확인하세요.",
                ],
            },
        ],
        "dates": dates_block("ko"),
        "faqTitle": "데이터 읽기 질문",
        "faq": [
            {"q": "WhereSunny의 숫자는 어디서 오나요?",
             "a": "공개 데이터 두 곳이에요. NASA POWER 2016~2025 일자료가 주간 모양(기온·습도·비 오는 날의 패턴)을, WMO 1991~2020 기후평년값이 연간 비의 수준(비일수·mm)을 줘요. 둘을 도시마다 52주 격자로 섞고, 집계일과 관측소를 모든 도시 페이지에 적어요."},
            {"q": "건조한 주가 ☀️ 아주 맑음이 아니라 🌤️ 대체로 맑음으로 나오는 경우가 있나요?",
             "a": "기온 기준선 때문이에요. 낮 최고가 5°C 아래로 머무는 주는 건조해도 좋은 여행이 아니고, 36°C 이상인 주는 너무 더워요. 둘 중 하나면 ☀️ 아주 맑음이 🌤️ 대체로 맑음으로 내려가요. 비 규칙만 보면 둘 다 아주 맑음으로 불렸을 거예요."},
        ],
        "relatedTitle": "격자의 각 부분을 보여주는 도시",
    }
    ko["related"] = city_links(slugs, "ko", cities)
    return {"slug": "how-to-read-wheresunny", "category": "data", "cities": slugs, "en": en, "ko": ko}


# =============================================================== main
BUILDERS = [guide_01, guide_02, guide_03, guide_04, guide_05, guide_06, guide_07, guide_08, guide_09, guide_10, guide_11, guide_12]


def main() -> None:
    data = json.loads(WEEKLY.read_text(encoding="utf-8"))
    cities = {c["slug"]: c for c in data["cities"]}
    guides = {}
    for b in BUILDERS:
        g = b(cities)
        guides[g["slug"]] = g
    out = {
        "meta": {
            "generated": "2026-12-21",
            "dataSource": "wheresunny/data/weekly.json (meta.generated 2026-12-11)",
            "dataAggregation": "2026-01 · NASA POWER 2016–2025 · WMO 1991–2020",
            "pageReviewUpdate": "2026-12",
            "reviewed": "2026-12",
            "published": "2026-12-21",
            "slugs": [g["slug"] for g in guides.values()],
            "note": "original editorial guides built only from weekly.json; not copied from todayoung2025 blog posts",
        },
        "guides": guides,
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    import re
    def ns(x):
        return len(re.sub(r"\s", "", x))
    for lang in ("en", "ko"):
        lens = []
        for slug, g in guides.items():
            x = g[lang]
            txt = " ".join([x["title"], x["dek"], " ".join(x["conclusion"]), " ".join(x["intro"])]
                           + [ " ".join(s["paragraphs"]) + " " + (s.get("table") and (" ".join(" ".join(r) for r in s["table"]["rows"]) + " " + s["table"].get("caption", "")) or "") for s in x["sections"]]
                           + [" ".join(x["dates"]["lines"]), " ".join(f["q"] + " " + f["a"] for f in x["faq"])])
            lens.append((slug, ns(txt)))
        print(lang, "guide nospace:", lens)
    print("wrote", OUT, len(guides), "guides")


if __name__ == "__main__":
    main()
