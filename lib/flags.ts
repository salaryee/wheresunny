/**
 * ISO 3166-1 alpha-2 → the flag emoji.
 *
 * A flag emoji is not a picture but a pair of Regional Indicator letters, so the
 * conversion is arithmetic: 'V' → U+1F1FB, 'N' → U+1F1F3, together 🇻🇳. Every code
 * the city data carries is a real alpha-2 (GU, HK, MP, NC, PF included), so no lookup
 * table is needed and a missing or malformed code simply yields no flag.
 */
export function flagOf(cc: string | null | undefined): string {
  if (!cc) return "";
  const code = cc.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return "";
  const base = 0x1f1e6; // REGIONAL INDICATOR SYMBOL LETTER A
  return String.fromCodePoint(...[...code].map((ch) => base + ch.charCodeAt(0) - 65));
}
