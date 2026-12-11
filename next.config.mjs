/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async redirects() {
    return [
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
    ];
  },
};

export default nextConfig;
