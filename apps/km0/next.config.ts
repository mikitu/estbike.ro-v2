import { resolve } from "node:path";
import type { NextConfig } from "next";

const repository = resolve(__dirname, "../..");

const config: NextConfig = {
  // Keep the optional second local dev server independent of the default dev lock.
  distDir: process.env.NODE_ENV === "development" && process.env.ESTBIKE_KM0_SECONDARY === "1"
    ? ".next/secondary" : ".next",
  turbopack: { root: repository },
  outputFileTracingRoot: repository,
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
