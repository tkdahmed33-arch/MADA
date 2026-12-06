import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  basePath: "/MADA",
  assetPrefix: "/MADA/",
};

export default nextConfig;
