import { NextResponse } from "next/server";
import { getCity } from "@/lib/data";
import { seriesOf } from "@/lib/origin";

export const runtime = "nodejs";

/** 52-week series of one city — used when the reader switches departure city. */
export async function GET(_req: Request, { params }: { params: { slug: string } }) {
  const city = getCity(params.slug);
  if (!city) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(
    {
      slug: city.slug,
      en: city.en,
      ko: city.ko,
      cEn: city.countryEn,
      cKo: city.countryKo,
      cc: city.cc,
      series: seriesOf(city),
    },
    { headers: { "cache-control": "public, max-age=3600, s-maxage=604800, stale-while-revalidate=2592000" } }
  );
}
