import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  // Keep the Playwright server's cache separate from the interactive dev server.
  distDir: process.env.SETTLE_NEXT_DIST_DIR ?? ".next",
};

export default config;
