import type { NextConfig } from "next";

const config: NextConfig = {
  agentRules: false,
  devIndicators: false,
  images: { qualities: [75, 85] },
  experimental: { agentUpgrade: false },
};

export default config;
