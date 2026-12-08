import type { NextConfig } from "next";

/**
 * The whole app lives under one base path:
 *   - live owner analytics: BASE_PATH=/analytics      (hostai.kz/analytics, login at /analytics/login)
 *   - seeded demo:          BASE_PATH=/demoanalytics  (hostai.kz/demoanalytics)
 *
 * /admin on hostai.kz is NOT this app: it is the HostAI product Admin console
 * served by sj-test-vision.
 */
const raw = process.env.NEXT_PUBLIC_BASE_PATH ?? process.env.BASE_PATH;
const basePath = (raw || "/demoanalytics").replace(/\/$/, "") || "/demoanalytics";

const dataMode = process.env.NEXT_PUBLIC_DATA_MODE || process.env.DATA_MODE || "demo";
const isLive = dataMode === "live";

const nextConfig: NextConfig = {
  output: "standalone",
  basePath,
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  env: {
    // Force-inline into client bundles (static process.env.NEXT_PUBLIC_* reads).
    NEXT_PUBLIC_BASE_PATH: basePath,
    NEXT_PUBLIC_DATA_MODE: dataMode,
    NEXT_PUBLIC_PUBLIC_LOGIN_PATH: `${basePath}/login`,
    NEXT_PUBLIC_SITE_ORIGIN: process.env.NEXT_PUBLIC_SITE_ORIGIN || "https://www.hostai.kz",
  },
  async redirects() {
    return [
      // The dashboard is the base-path root; old .../admin bookmarks land there.
      { source: "/admin", destination: "/", permanent: false },
      { source: "/admin/login", destination: "/login", permanent: false },
      // Owners were given hostai.kz/login; keep it working (the load balancer
      // still sends /login here).
      ...(isLive
        ? [{ source: "/login", destination: `${basePath}/login`, basePath: false as const, permanent: false }]
        : []),
    ];
  },
};

export default nextConfig;
