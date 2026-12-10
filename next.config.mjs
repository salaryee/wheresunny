/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async redirects() {
    return [
      // short share links used by earlier mock-ups: /c/chiang-mai-vs-bangkok/oct-w4
      { source: "/c/:pair/:week", destination: "/compare/:pair/:week", permanent: true },
      { source: "/ko/c/:pair/:week", destination: "/ko/compare/:pair/:week", permanent: true },
    ];
  },
};

export default nextConfig;
