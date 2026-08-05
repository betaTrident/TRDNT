import type { NextConfig } from "next";
import withPWAInit from "@ducanh2912/next-pwa";

/**
 * PWA is disabled in development (see disable flag below).
 * Production builds use `next build` without --turbopack because the PWA
 * Workbox plugin does not support Turbopack production builds yet.
 *
 * Cloudflare deployment (Phase 0+):
 *   npx @opennextjs/cloudflare build
 *   wrangler pages deploy .open-next/cloudflare --project-name=trdnt-pos
 * See wrangler.toml for OpenNext output directory notes.
 */
const withPWA = withPWAInit({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
  register: true,
  fallbacks: {
    document: "/offline",
  },
});

const nextConfig: NextConfig = {
  serverExternalPackages: ["@supabase/ssr"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
    ],
  },
};

export default withPWA(nextConfig);
