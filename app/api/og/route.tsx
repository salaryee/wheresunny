import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getCity, resolvePair, resolveWeek, CITY_COUNT } from "@/lib/data";
import { weekLabel, weekRange, weekYear } from "@/lib/format";
import { gradeOf } from "@/lib/comfort";
import { rainShort } from "@/lib/rain";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function font(file: string) {
  return readFile(path.join(process.cwd(), "assets", "fonts", file));
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const lang = url.searchParams.get("lang") === "ko" ? "ko" : "en";
  const w = resolveWeek(url.searchParams.get("w") ?? undefined);
  const year = weekYear(w);
  const pairParam = url.searchParams.get("pair");
  const cityParam = url.searchParams.get("city");

  const [reg400, reg700, reg900] = await Promise.all([
    font("NotoSansKR-400.ttf"),
    font("NotoSansKR-700.ttf"),
    font("NotoSansKR-900.ttf"),
  ]);

  let title = "WhereSunny";
  let sub = "Find your clearest week to travel";
  let big = "";
  let meta = "";
  let badge = "";

  if (!pairParam && !cityParam) {
    // home card (no city / pair): lead with the product promise, not a repeat of the logo
    title = lang === "ko" ? "가장 맑은 여행 주간" : "Find your clearest week";
    sub =
      lang === "ko"
        ? `${CITY_COUNT}개 여행지 · 52주 · WMO 평년값 + NASA 10년`
        : `${CITY_COUNT} destinations · 52 weeks · WMO normals + NASA`;
    meta = lang === "ko" ? "월 평균이 아니라 주 단위 날씨" : "Weekly weather, not monthly averages";
  }

  if (pairParam) {
    const pair = resolvePair(pairParam);
    if (pair) {
      const [a, b] = pair;
      const ka = a.weeks[w - 1];
      const kb = b.weeks[w - 1];
      title = `${lang === "ko" ? a.ko : a.en} vs ${lang === "ko" ? b.ko : b.en}`;
      big = `${ka.score} : ${kb.score}`;
      sub = lang === "ko" ? `${weekLabel(w, "ko", year)} · 같은 주간 비교` : `${weekLabel(w, "en", year)} · same week`;
      meta =
        lang === "ko"
          ? `${a.ko} 비는 ${rainShort(ka.rain, "ko")} · ${b.ko} 비는 ${rainShort(kb.rain, "ko")}`
          : `${a.en}: ${rainShort(ka.rain, "en")} · ${b.en}: ${rainShort(kb.rain, "en")}`;
    }
  } else if (cityParam) {
    const city = getCity(cityParam);
    if (city) {
      const k = city.weeks[w - 1];
      const name = lang === "ko" ? city.ko : city.en;
      title = name;
      big = String(k.score);
      sub = `${gradeOf(k.rain, k.mm, k.tmax)[lang]} · ${weekLabel(w, lang, year)} · ${weekRange(w, lang, year)}`;
      meta =
        lang === "ko"
          ? `${city.countryKo} · 비는 ${rainShort(k.rain, "ko")} · ${Math.round(k.tmax)}°/${Math.round(k.tmin)}°C`
          : `${city.countryEn} · ${rainShort(k.rain, "en")} · ${Math.round(k.tmax)}°/${Math.round(k.tmin)}°C`;
      badge = k.badge === "s" ? (lang === "ko" ? "Clear & Shoulder" : "Clear & Shoulder") : k.badge === "p" ? (lang === "ko" ? "성수기" : "Peak season") : "";
    }
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(160deg, #EAF2FE 0%, #F7F9FC 46%, #FFF6E6 100%)",
          fontFamily: "NotoKR",
          color: "#0B1220",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div
            style={{
              width: "30px",
              height: "30px",
              borderRadius: "999px",
              background: "linear-gradient(180deg,#FFC763,#F09A16)",
            }}
          />
          <div style={{ display: "flex", fontSize: "34px", fontWeight: 900, letterSpacing: "-1px" }}>
            <div>Where</div>
            <div style={{ color: "#E8900C" }}>Sunny</div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          {badge ? (
            <div
              style={{
                display: "flex",
                alignSelf: "flex-start",
                padding: "8px 16px",
                borderRadius: "10px",
                background: "#FFF6E3",
                border: "1px solid #FBE4B7",
                color: "#B26A00",
                fontSize: "22px",
                fontWeight: 700,
                marginBottom: "18px",
              }}
            >
              <div>✦</div>
              <div>{badge}</div>
            </div>
          ) : null}
          <div style={{ display: "flex", alignItems: "flex-end", gap: "28px" }}>
            <div style={{ display: "flex", fontSize: title.length > 22 ? "76px" : "96px", fontWeight: 900, letterSpacing: "-3px", lineHeight: 1 }}>
              {title}
            </div>
            {big ? (
              <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                <div style={{ display: "flex", fontSize: "96px", fontWeight: 900, color: "#E8900C", letterSpacing: "-3px", lineHeight: 1 }}>{big}</div>
                <div style={{ display: "flex", fontSize: "26px", fontWeight: 700, color: "#8A6413" }}>
                  {lang === "ko" ? "쾌적도 /100" : "weather fit /100"}
                </div>
              </div>
            ) : null}
          </div>
          <div style={{ marginTop: "18px", fontSize: "32px", fontWeight: 400, color: "#4A5A6E" }}>{sub}</div>
          {meta ? <div style={{ marginTop: "8px", fontSize: "28px", fontWeight: 700, color: "#64748B" }}>{meta}</div> : null}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "24px", color: "#8A97A8" }}>
          <div style={{ display: "flex" }}>wheresunny.app</div>
          <div style={{ display: "flex" }}>{lang === "ko" ? "WMO 평년값 + NASA 10년" : "WMO normals + 10 years of NASA"}</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "NotoKR", data: reg400, weight: 400, style: "normal" },
        { name: "NotoKR", data: reg700, weight: 700, style: "normal" },
        { name: "NotoKR", data: reg900, weight: 900, style: "normal" },
      ],
    }
  );
}
