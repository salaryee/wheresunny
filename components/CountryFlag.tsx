import { flagOf } from "@/lib/flags";

/**
 * The country's flag as a decoration next to its name.
 *
 * It carries no text of its own: the country name beside it (or, where the city name
 * already is the country, the city name above it) is what a screen reader reads, so
 * the emoji is hidden from the accessibility tree instead of being announced twice.
 * The `flag` class pins it to the platform's emoji font — the text faces have no flag
 * glyphs and would draw the two Regional Indicator letters as boxed letters.
 */
export function CountryFlag({ cc, className }: { cc: string; className?: string }) {
  const flag = flagOf(cc);
  if (!flag) return null;
  return (
    <span aria-hidden="true" className={className ? `flag ${className}` : "flag"}>
      {flag}
    </span>
  );
}
