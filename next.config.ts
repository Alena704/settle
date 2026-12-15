import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const config = (phase: string): NextConfig => ({
  poweredByHeader: false,
  devIndicators: false,
  // Keep interactive development, E2E and production builds independent.
  distDir: process.env.SETTLE_NEXT_DIST_DIR
    ?? (phase === PHASE_DEVELOPMENT_SERVER ? ".next-local" : ".next"),
});

export default config;
