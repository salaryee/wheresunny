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
