import type { NextConfig } from "next";

/**
 * GITHUB_PAGES=true builds a static export for GitHub Pages under
 * NEXT_PUBLIC_BASE_PATH (e.g. /vianomad-tours). Without it the app builds and
 * runs as before (`pnpm build && pnpm start`, used by the e2e tests).
 */
const pages = process.env.GITHUB_PAGES === "true";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: { unoptimized: true }, // media is pre-built by tools/build-assets.mjs
  ...(pages ? { output: "export", trailingSlash: true, basePath } : {}),
};

export default nextConfig;
