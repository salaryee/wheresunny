import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getCity, resolvePair, resolveWeek } from "@/lib/data";
import { weekLabel, weekYear } from "@/lib/format";
import { gradeOf } from "@/lib/comfort";
import { rainDaysPerWeek } from "@/lib/rain";
import { weekName } from "@/lib/timing-words";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* Every card is one photograph with the same four-layer scrim on top: a strip of
   shade where the wordmark sits on sky, a corner vignette so the amber holds on
   a white cliff, a little shade at the very bottom for the domain, and the text
   bed on the left that is gone by ~92% width so the right of the photograph
   keeps its sunlight. The numbers are the ones tuned on the home candidate
   (work/ws-og-photo/card3.cjs). */
const HOME_K = 1.12;
const HOME_VIGNETTE = 1.5;
const PHOTO_K = 1.0;
const PHOTO_VIGNETTE = 1.0;

const AMBER = "#FBBF24";
const WHITE = "#FFFFFF";

const SHADOW_TITLE = "0 2px 7px rgba(0,0,0,0.62), 0 6px 30px rgba(0,0,0,0.55)";
const SHADOW_SUB = "0 2px 6px rgba(0,0,0,0.62), 0 4px 20px rgba(0,0,0,0.50)";
const SHADOW_MARK = "0 2px 7px rgba(0,0,0,0.60), 0 3px 16px rgba(0,0,0,0.45)";

/**
 * The title is one line, so its size follows the name: a Hangul syllable is about one
 * em wide and a Latin letter about 0.6, which puts "Patagonia · El Calafate" at 75 px
 * inside the same 1010 px bed where "Bali" sits at 92 px.
 *
 * Both lines are held to one row (`nowrap`), so the floor is what a name that fills the
 * bed wears instead of running off the card. Two long island names
 * ("Seychelles · Victoria vs Zanzibar · Stone Town", ~27 em) put the title at 44 px —
 * it used to floor at 54, and 27 em of Noto Sans KR 900 at 54 px is ~1160 px in a
 * 1010 px bed, so the name ran off the card. The widest head-to-head subtitle
 * ("Seychelles · Victoria 0 rainy days vs Mauritius · Port Louis 4 days", ~37 em) puts
 * the subtitle at 32 px, where the widest pair in the data lands at 969 px of the bed:
 * full, and not cut.
 */
const CJK = /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]/;
function emWidth(text: string): number {
  let em = 0;
  for (const ch of text) em += CJK.test(ch) ? 1 : ch === " " ? 0.3 : 0.62;
  return em;
}
function titleFit(text: string): number {
  return Math.max(44, Math.min(92, Math.floor(1010 / Math.max(1, emWidth(text)))));
}
function subFit(text: string): number {
  return Math.max(32, Math.min(42, Math.floor(1010 / Math.max(1, emWidth(text)))));
}

async function font(file: string) {
  return readFile(path.join(process.cwd(), "assets", "fonts", file));
}

/* The three weights used to be read on every request. They do not change inside a
   deployment, so a warm instance keeps them once: the reads are ~7 MB of TTF. */
let fontCache: Promise<{ reg700: Buffer; reg900: Buffer }> | null = null;
function fonts() {
  if (!fontCache) {
    // 400 is not used by this card (every line is 700 or 900), so it is not read:
    // satori parses each font it is given, and the sheet was paying for a weight
    // nobody renders (2026-12-14).
    fontCache = Promise.all([font("NotoSansKR-700.ttf"), font("NotoSansKR-900.ttf")])
      .then(([reg700, reg900]) => ({ reg700, reg900 }))
      .catch((err) => {
        fontCache = null;
        throw err;
      });
  }
  return fontCache;
}

/* public/ is copied into the deployment but not into the function bundle unless
   next.config.mjs asks for it (outputFileTracingIncludes). Read it from disk
   when it is there, and fall back to the site's own static URL otherwise — that
   second path is served by the CDN before any function runs, so it works on
   Vercel either way. */
const photoCache = new Map<string, Buffer | null>();

async function photo(slug: string, origin: string): Promise<Buffer | null> {
  const key = slug;
  if (photoCache.has(key)) return photoCache.get(key)!;
  let buf: Buffer | null = null;
  try {
    buf = await readFile(path.join(process.cwd(), "public", "og-photos", `${slug}.jpg`));
  } catch {
    try {
      const res = await fetch(new URL(`/og-photos/${slug}.jpg`, origin), { cache: "force-cache" });
      if (res.ok) buf = Buffer.from(await res.arrayBuffer());
    } catch {
      buf = null;
    }
  }
  photoCache.set(key, buf);
  return buf;
}

const full = (key: string, backgroundImage: string, height = "630px") => (
  <div
    key={key}
    style={{
      position: "absolute",
      top: 0,
      left: 0,
      width: "1200px",
      height,
      backgroundImage,
      display: "flex",
    }}
  />
);

function scrimLayers(k: number, vignette: number) {
  const a = (v: number) => Math.min(0.95, v * k).toFixed(3);
  const layers = [
    full(
      "top",
      `linear-gradient(180deg, rgba(4,12,24,${a(0.46)}) 0%, rgba(4,12,24,${a(0.18)}) 55%, rgba(4,12,24,0) 100%)`,
      "230px",
    ),
    full(
      "bottom",
      `linear-gradient(180deg, rgba(4,12,24,0) 50%, rgba(4,12,24,${a(0.14)}) 70%, rgba(4,12,24,${a(0.30)}) 84%, rgba(4,12,24,${a(0.56)}) 100%)`,
    ),
    full(
      "left",
      `linear-gradient(90deg, rgba(4,12,24,${a(0.70)}) 0%, rgba(4,12,24,${a(0.56)}) 20%, rgba(4,12,24,${a(0.44)}) 40%, rgba(4,12,24,${a(0.32)}) 58%, rgba(4,12,24,${a(0.20)}) 72%, rgba(4,12,24,${a(0.08)}) 84%, rgba(4,12,24,0) 92%)`,
    ),
  ];
  if (vignette) {
    layers.push(
      full(
        "corner",
        `radial-gradient(circle at 0% 0%, rgba(4,12,24,${(0.6 * vignette).toFixed(3)}) 0%, rgba(4,12,24,${(0.34 * vignette).toFixed(3)}) 32%, rgba(4,12,24,0) 68%)`,
        "300px",
      ),
    );
  }
  return layers;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const lang = url.searchParams.get("lang") === "ko" ? "ko" : "en";
  const w = resolveWeek(url.searchParams.get("w") ?? undefined);
  const year = weekYear(w);
  const pairParam = url.searchParams.get("pair");
  const cityParam = url.searchParams.get("city");

  const { reg700, reg900 } = await fonts();
  // one card, three shapes: home promise · one city's week · two cities head to head
  let kind: "home" | "city" | "compare" = "home";
  let title = lang === "ko" ? "비 때문에 여행 망치기 싫다면" : "Don't let rain ruin your trip";
  let sub = lang === "ko" ? "비 없는 주간으로 여행 일정을 잡아보세요" : "Plan around rain-free weeks";
  let badge = "";
  let line = "";
  let slug = "home";

  if (pairParam) {
    const pair = resolvePair(pairParam);
    if (pair) {
      const [a, b] = pair;
      const ka = a.weeks[w - 1];
      const kb = b.weeks[w - 1];
      const na = Math.round(ka.rain);
      const nb = Math.round(kb.rain);
      // the drier city leads the subtitle, and its own figure sits right after its name
      const win = nb < na ? b : a;
      const lose = nb < na ? a : b;
      const winDays = nb < na ? nb : na;
      const loseDays = nb < na ? na : nb;
      kind = "compare";
      title = `${lang === "ko" ? a.ko : a.en} vs ${lang === "ko" ? b.ko : b.en}`;
      badge = lang === "ko" ? `⚖️ ${weekLabel(w, lang, year)} 비교` : `⚖️ ${weekLabel(w, lang, year)} comparison`;
      line =
        lang === "ko"
          ? winDays === 0 && loseDays === 0
            ? "비 오는 날 거의 없음"
            : `${win.ko} 비 ${winDays}일 vs ${lose.ko} ${loseDays}일`
          : winDays === 0 && loseDays === 0
            ? "almost no rain in either"
            : `${win.en} ${winDays === 0 ? "0 rainy days" : `${winDays} rainy ${winDays === 1 ? "day" : "days"}`} vs ${lose.en} ${loseDays} ${loseDays === 1 ? "day" : "days"}`;
      // the drier city gets the photograph
      slug = win.slug;
    }
  } else if (cityParam) {
    const city = getCity(cityParam);
    if (city) {
      const k = city.weeks[w - 1];
      const band = gradeOf(k.rain, k.mm, k.tmax);
      kind = "city";
      title = lang === "ko" ? city.ko : city.en;
      // clear but cold is not the card's promise: a dry week at 6° wears the winter
      // pill instead of the yellow sun (a wet cold week keeps its rain grade)
      const chilly = k.tmax < 10 && (band.tone === "ideal" || band.tone === "clear");
      badge = chilly
        ? lang === "ko"
          ? "❄️ 맑지만 추움"
          : "❄️ Dry & Chilly"
        : `${band.emoji} ${lang === "ko" ? band.ko : band.en}`;
      // the same figure the week title carries: a week name, rainy days a week, the pair
      line = `${weekName(w, lang)} · ${rainDaysPerWeek(k.rain, lang)} · ${Math.round(k.tmax)}°/${Math.round(k.tmin)}°C`;
      slug = city.slug;
    }
  }

  const buf = await photo(slug, url.origin);
  const img = buf ? `data:image/jpeg;base64,${buf.toString("base64")}` : null;

  const titleSize = kind === "home" ? (lang === "ko" ? 82 : 76) : titleFit(title);
  const subSize = kind === "home" ? 45 : subFit(line);
  const pillText = kind === "home" ? "" : badge;

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 72px",
          position: "relative",
          backgroundColor: "#0B1220",
          fontFamily: "NotoKR",
          overflow: "hidden",
        }}
      >
        {img ? (
          <img
            src={img}
            width={1200}
            height={630}
            style={{ position: "absolute", top: 0, left: 0, width: "1200px", height: "630px", objectFit: "cover" }}
          />
        ) : null}
        {scrimLayers(kind === "home" ? HOME_K : PHOTO_K, kind === "home" ? HOME_VIGNETTE : PHOTO_VIGNETTE)}

        <div style={{ display: "flex", alignItems: "center", gap: "10px", position: "relative" }}>
          <div style={{ display: "flex", fontSize: "40px", lineHeight: 1, textShadow: SHADOW_MARK }}>☀️</div>
          <div
            style={{
              display: "flex",
              fontSize: "40px",
              fontWeight: 900,
              letterSpacing: "-1.5px",
              lineHeight: 1,
              textShadow: SHADOW_MARK,
            }}
          >
            <div style={{ color: WHITE }}>Where</div>
            <div style={{ color: AMBER }}>Sunny</div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            position: "relative",
            maxWidth: "1010px",
          }}
        >
          {kind === "home" ? (
            <div
              style={{
                display: "flex",
                width: "84px",
                height: "8px",
                borderRadius: "4px",
                background: "linear-gradient(90deg,#FFC763,#F09A16)",
                marginBottom: "26px",
              }}
            />
          ) : null}

          {pillText ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                alignSelf: "flex-start",
                padding: "12px 26px",
                borderRadius: "999px",
                backgroundColor: "rgba(255,255,255,0.95)",
                color: "#0B1220",
                fontSize: "30px",
                fontWeight: 700,
                lineHeight: 1.1,
                marginBottom: "26px",
              }}
            >
              <div>{pillText}</div>
            </div>
          ) : null}

          <div
            style={{
              display: "flex",
              fontSize: `${titleSize}px`,
              fontWeight: 900,
              letterSpacing: "-2.5px",
              lineHeight: 1.06,
              color: WHITE,
              textShadow: SHADOW_TITLE,
              whiteSpace: kind === "home" ? "normal" : "nowrap",
            }}
          >
            {title}
          </div>

          <div
            style={{
              display: "flex",
              marginTop: kind === "home" ? "22px" : "18px",
              fontSize: `${subSize}px`,
              fontWeight: 700,
              letterSpacing: "-1px",
              lineHeight: 1.2,
              color: "rgba(255,255,255,0.97)",
              textShadow: SHADOW_SUB,
              whiteSpace: "nowrap",
            }}
          >
            {kind === "home" ? sub : line}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            fontSize: "28px",
            fontWeight: 700,
            color: "rgba(255,255,255,0.92)",
            textShadow: SHADOW_SUB,
            position: "relative",
          }}
        >
          wheresunny.app
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "NotoKR", data: reg700, weight: 700, style: "normal" },
        { name: "NotoKR", data: reg900, weight: 900, style: "normal" },
      ],
      headers: {
        // What a card costs: one photograph composited under four scrim layers and
        // encoded to a ~1.2 MB PNG. Locally that is ~350 ms of the ~400 ms render and
        // the fonts are ~40 ms, so the only real lever is how often it is drawn at
        // all — hence a week instead of a day (2026-12-14).
        //
        // Vercel keeps only `max-age` on a function response (a live /api/og answers
        // `public, max-age=86400` with no s-maxage), and the edge reads that as the CDN
        // lifetime — so the week has to be carried by max-age here, not by s-maxage.
        // The URL holds a version (OG_V in lib/metadata.ts), so a card that changes
        // ships under a new address and nobody is served the old picture.
        "cache-control": "public, max-age=604800, s-maxage=604800, stale-while-revalidate=86400",
      },
    }
  );
}
