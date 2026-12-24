import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["cubing"],
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
