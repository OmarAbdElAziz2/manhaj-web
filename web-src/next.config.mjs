/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  // Optional basePath for GitHub Pages project sites (e.g. /manhaj).
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
