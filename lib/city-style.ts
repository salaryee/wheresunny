/**
 * Destination style — the 15% "style balance" axis of the home recommendation
 * (2026-12-23, the 60/25/15 weights).
 *
 * The dataset carries no city/resort tag, so this is the provisional manual mapping
 * from the weight simulation (notes/wheresunny-reco-weight-sim-2026-12-23/report.md,
 * appendix A). Every slug that is not listed reads as a city break. A resort is a
 * destination whose reason to go is the sea, a resort or an island; the ambiguous
 * names (Da Nang, Miami, San Juan) follow "why do you go there".
 *
 * The balance slot does not add a score — it caps how many places of one style may
 * sit in the top five (lib/reco.ts, RECO_STYLE_CAP), so a rainy-season list cannot
 * become five Japanese cities in a row. Keep this list in step with the simulation
 * if the mapping changes: the quota only fires where another style is available.
 */
export type CityStyle = "city" | "resort";

/** resort destinations (report appendix A — KO near pool and EN pool) */
export const RESORT_SLUGS: readonly string[] = [
  // KO near pool
  "bali-seminyak",
  "phuket",
  "cebu",
  "boracay",
  "naha-okinawa",
  "da-nang",
  // EN pool
  "miami",
  "tulum",
  "cancun",
  "san-juan",
  "ushuaia",
];

const RESORT = new Set(RESORT_SLUGS);

export function cityStyleOf(slug: string): CityStyle {
  return RESORT.has(slug) ? "resort" : "city";
}
