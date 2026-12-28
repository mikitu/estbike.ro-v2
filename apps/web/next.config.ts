import { resolve } from "node:path";
import type { NextConfig } from "next";

const repository = resolve(__dirname, "../..");

const config: NextConfig = {
  distDir: process.env.ESTBIKE_WEB_DIST_DIR ?? ".next",
  turbopack: { root: repository },
  outputFileTracingRoot: repository,
  agentRules: false,
  devIndicators: false,
  images: { qualities: [75, 85] },
  async headers() {
    return [{
      source: "/assets/adventure/maps/:asset(.*-relief\\.webp)",
      headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" }],
    }];
  },
  experimental: { agentUpgrade: false },
};

export default config;
