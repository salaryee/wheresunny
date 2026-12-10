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
    ];
  },
};

export default nextConfig;
