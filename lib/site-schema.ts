import type { Lang } from "./types";
import { DESC_EN, DESC_KO, SITE_URL } from "./metadata";

/**
 * Who makes WhereSunny, and which accounts are WhereSunny's own — one object per
 * page, on the two home pages only.
 *
 * Google reads `sameAs` to decide that the Pinterest profile, the YouTube channel
 * and the Naver blog are the same brand as this domain, which is what makes the
 * name "WhereSunny" attach to wheresunny.app and not to some unrelated site. Only
 * accounts that answer on their own URL belong here: a profile that 404s or is
 * private is worse than no line at all, because the claim then points nowhere.
 *
 * 2026-12-14, all four re-checked at HTTP 200 before this went in:
 *   https://www.pinterest.com/wheresunnyapp/   profile, English pins
 *   https://www.youtube.com/@wheresunnyapp     channel, English shorts
 *   https://blog.naver.com/todayoung2025       Korean blog that feeds the site
 *   https://www.instagram.com/wheresunny.app/  profile, opened 2026-12-14 with 3 posts
 */

export const SAME_AS = [
  "https://www.pinterest.com/wheresunnyapp/",
  "https://www.youtube.com/@wheresunnyapp",
  "https://blog.naver.com/todayoung2025",
  "https://www.instagram.com/wheresunny.app/",
];

const ORG_ID = `${SITE_URL}/#organization`;
const SITE_ID = `${SITE_URL}/#website`;

/** The mark, at the size Google asks for (≥112px). `icon-512.png` does not exist. */
const LOGO = `${SITE_URL}/icon-192.png`;

/**
 * `@graph`, not two separate scripts: `publisher: {"@id": …}` is what joins the
 * WebSite to the Organization instead of leaving two entities that happen to share
 * a name. The WebSite's `url` stays the site root on both languages — /ko is a
 * section of the same site, so its `inLanguage` says which language this page is.
 */
export function siteSchema(lang: Lang) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": ORG_ID,
        name: "WhereSunny",
        url: SITE_URL,
        logo: LOGO,
        description: DESC_EN,
        sameAs: SAME_AS,
      },
      {
        "@type": "WebSite",
        "@id": SITE_ID,
        name: "WhereSunny",
        url: SITE_URL,
        description: lang === "ko" ? DESC_KO : DESC_EN,
        inLanguage: lang,
        publisher: { "@id": ORG_ID },
      },
    ],
  };
}
