import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: { unoptimized: true }, // media is pre-built by tools/build-assets.mjs
};

export default nextConfig;
