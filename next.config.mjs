/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    // the OG route reads its photographs from public/og-photos at request time, and
    // Vercel only ships files a function is traced to; without this the serverless
    // bundle has no og-photos and every card falls back to a plain gradient
    outputFileTracingIncludes: {
      "/api/og": ["./public/og-photos/**/*", "./assets/fonts/**/*"],
    },
  },
  /*
   * What the CDN is allowed to keep, and for how long.
   *
   * Every page this site draws is the same HTML for every reader: the departure
   * city, °C/°F and the holiday file arrive client-side (from /api/geo and
   * localStorage) after the HTML is already on screen, so nothing in a page is
   * built from a cookie, an IP header or who is asking. That makes the whole page
   * safe to hold at the edge, and a traffic spike then costs one origin render per
   * URL per window instead of one per reader — no ISR write per view, and Neon is
   * only asked for the ticker (one query per five minutes).
   *
   * `?w=` and `?from=` are part of the cache key, so a shared week link keeps its
   * own entry. Regional weather for 52 weeks does not change between deploys; a
   * deploy purges the edge anyway, which is what `stale-while-revalidate` leans on:
   * one reader waits, everybody else gets the page immediately.
   */
  async headers() {
    const cache = (maxAge, sMaxAge, swr) => [
      { key: "Cache-Control", value: `public, max-age=${maxAge}, s-maxage=${sMaxAge}, stale-while-revalidate=${swr}` },
    ];
    const private_ = (value) => [{ key: "Cache-Control", value }];
    return [
      // the home board is this month's; the ticker behind it is at most five minutes old,
      // and the HTML itself is only allowed to stand in for five more (it carries the
      // ticker row that was true when it was built, so an hour-old copy would show an
      // hour-old count until the client refreshed it)
      { source: "/", headers: cache(60, 300, 300) },
      { source: "/ko", headers: cache(60, 300, 300) },
      // city screens: 52 weeks of normals, rebuilt only when the dataset is rebuilt
      { source: "/city/:slug", headers: cache(300, 86400, 604800) },
      { source: "/ko/city/:slug", headers: cache(300, 86400, 604800) },
      // one week of one city, where a `?w=` link lands (middleware rewrites it here)
      { source: "/city/:slug/w/:week", headers: cache(3600, 604800, 2592000) },
      { source: "/ko/city/:slug/w/:week", headers: cache(3600, 604800, 2592000) },
      // v10 mode A — destination + month (same on-demand ISR rule as the week page)
      { source: "/city/:slug/m/:month", headers: cache(3600, 604800, 2592000) },
      { source: "/ko/city/:slug/m/:month", headers: cache(3600, 604800, 2592000) },
      // a head-to-head of two cities in one week never changes
      { source: "/compare/:pair/:week", headers: cache(3600, 604800, 2592000) },
      { source: "/ko/compare/:pair/:week", headers: cache(3600, 604800, 2592000) },
      // the explorer re-orders by month (and by "this month" on the home board)
      { source: "/destinations", headers: cache(60, 3600, 86400) },
      { source: "/ko/destinations", headers: cache(60, 3600, 86400) },
      // the monthly landing pages: one month's ranking, fixed until the data is rebuilt
      { source: "/best-time/:month", headers: cache(300, 86400, 604800) },
      { source: "/ko/month/:month", headers: cache(300, 86400, 604800) },
      { source: "/about", headers: cache(3600, 604800, 2592000) },
      { source: "/ko/about", headers: cache(3600, 604800, 2592000) },
      { source: "/privacy", headers: cache(3600, 604800, 2592000) },
      { source: "/ko/privacy", headers: cache(3600, 604800, 2592000) },
      // the policy pages (terms · contact) are static text that changes once a year at most
      { source: "/terms", headers: cache(3600, 604800, 2592000) },
      { source: "/ko/terms", headers: cache(3600, 604800, 2592000) },
      { source: "/contact", headers: cache(3600, 604800, 2592000) },
      { source: "/ko/contact", headers: cache(3600, 604800, 2592000) },
      // the week slices the finder fetches: one file per week, ~25 KB, never per reader
      { source: "/data/:path*", headers: cache(300, 86400, 604800) },
      // a departure city's 52-week series, read when the reader changes their origin
      { source: "/api/series/:slug", headers: cache(3600, 604800, 2592000) },
      // the home holiday card's weekly candidates, read only when a country needs other weeks
      { source: "/api/holiday-picks", headers: cache(3600, 604800, 2592000) },
      // the ticker's JSON: the Neon read behind it is cached for five minutes
      { source: "/api/trending", headers: cache(300, 300, 600) },
      // (/api/og sets its own — ImageResponse already ships a cache-control, and a
      //  second one from here would travel beside it as a conflicting value)
      // …and these two belong to the reader in front of us, so never held anywhere
      { source: "/api/geo", headers: private_("private, no-store, max-age=0") },
      { source: "/api/track", headers: private_("no-store") },
    ];
  },
  async redirects() {
    return [
      // "/en" is not a language of this site (English lives at the root), but people
      // and old links still type it — send it to the page it means, permanently
      { source: "/en", destination: "/", permanent: true },
      { source: "/en/:path*", destination: "/:path*", permanent: true },
      // short share links used by earlier mock-ups: /c/chiang-mai-vs-bangkok/oct-w4
      { source: "/c/:pair/:week", destination: "/compare/:pair/:week", permanent: true },
      { source: "/ko/c/:pair/:week", destination: "/ko/compare/:pair/:week", permanent: true },
      // short name readers type and share: bali is the Seminyak dataset
      { source: "/city/bali", destination: "/city/bali-seminyak", permanent: true },
      { source: "/ko/city/bali", destination: "/ko/city/bali-seminyak", permanent: true },
      // four destinations sat in the same NASA grid cell as another city and were folded
      // into it; old links, bookmarks and search results land on the city that remains
      { source: "/city/hoi-an", destination: "/city/da-nang", permanent: true },
      { source: "/city/bali-ubud", destination: "/city/bali-seminyak", permanent: true },
      { source: "/city/sokcho", destination: "/city/gangneung", permanent: true },
      { source: "/city/jerusalem", destination: "/city/tel-aviv", permanent: true },
      { source: "/ko/city/hoi-an", destination: "/ko/city/da-nang", permanent: true },
      { source: "/ko/city/bali-ubud", destination: "/ko/city/bali-seminyak", permanent: true },
      { source: "/ko/city/sokcho", destination: "/ko/city/gangneung", permanent: true },
      { source: "/ko/city/jerusalem", destination: "/ko/city/tel-aviv", permanent: true },
      // seven cities are held out of v7 because the regional correction still paints
      // their real wet season as clear (data/exclusions.json, notes/wheresunny-v7-
      // exclusions-2026-12-11.md). Old city links land on the explorer instead of a 404.
      { source: "/city/cusco", destination: "/destinations", permanent: true },
      { source: "/city/galapagos", destination: "/destinations", permanent: true },
      { source: "/city/madeira-funchal", destination: "/destinations", permanent: true },
      { source: "/city/florianopolis", destination: "/destinations", permanent: true },
      { source: "/ko/city/cusco", destination: "/ko/destinations", permanent: true },
      { source: "/ko/city/galapagos", destination: "/ko/destinations", permanent: true },
      { source: "/ko/city/madeira-funchal", destination: "/ko/destinations", permanent: true },
      { source: "/ko/city/florianopolis", destination: "/ko/destinations", permanent: true },
      { source: "/city/sao-paulo", destination: "/destinations", permanent: true },
      { source: "/city/crete-chania", destination: "/destinations", permanent: true },
      { source: "/city/lisbon", destination: "/destinations", permanent: true },
      { source: "/ko/city/sao-paulo", destination: "/ko/destinations", permanent: true },
      { source: "/ko/city/crete-chania", destination: "/ko/destinations", permanent: true },
      { source: "/ko/city/lisbon", destination: "/ko/destinations", permanent: true },
    ];
  },
};

export default nextConfig;
