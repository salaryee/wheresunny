/**
 * ISO 3166-1 alpha-2 → the file our own server sends as that country's flag.
 *
 * A flag emoji is not a picture but a pair of Regional Indicator letters. Apple's and
 * Google's emoji faces draw the pair as a flag; Windows and most Linux desktops have no
 * glyph for it and print the two letters — "ID", "TH", "VN" — where the flag should be.
 * So the flag is a file instead: one 3:2 SVG per code under `public/flags/3x2`, from the
 * MIT-licensed country-flag-icons set (see `public/flags/LICENSE`), served from our own
 * origin. No CDN request, no emoji font, the same picture on every platform.
 *
 * Only a code that has a file is drawn: the list below is the directory's contents, so a
 * typo in the data ("UK" for "GB") yields no flag rather than a broken image icon.
 * `node scripts/verify_flags.mjs` re-checks that every `cc` in data/weekly.json is in it.
 */
const CODES =
  "AC AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ " +
  "CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET EU FI FJ FK FM FO " +
  "FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU IC ID IE IL IM IN IO IQ IR IS IT JE " +
  "JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP " +
  "MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA " +
  "RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TA TC TD TF TG TH TJ TK TL TM TN TO " +
  "TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XA XC XK XO YE YT ZA ZM ZW";

const KNOWN = new Set(CODES.split(" "));

/** the flag file for a code, or null when we ship none for it */
export function flagSrc(cc: string | null | undefined): string | null {
  if (!cc) return null;
  const code = cc.trim().toUpperCase();
  return code.length === 2 && KNOWN.has(code) ? `/flags/3x2/${code}.svg` : null;
}
