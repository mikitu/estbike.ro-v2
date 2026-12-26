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
  experimental: { agentUpgrade: false },
};

export default config;
