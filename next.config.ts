import type { NextConfig } from "next";
import path from "path";

const projectRoot = path.resolve(__dirname);
const isDev = process.env.NODE_ENV !== "production";

/**
 * The browser only talks to this site (`/api/*` proxies to RichBake), so connections stay on
 * 'self'. Product pictures are served by Cloudinary. Next.js injects inline bootstrap scripts,
 * hence 'unsafe-inline' for scripts; 'unsafe-eval' is needed only by the dev server.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com",
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws:" : ""}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  turbopack: {},
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          ...(isDev
            ? []
            : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
        ],
      },
    ];
  },
  webpack(config, { dev, isServer }) {
    if (dev && !isServer) {
      // Next.js 16 dev tools can resolve paths with different casing on Windows, which loads React
      // twice ("layout router not mounted"). Hash-based snapshots and a fixed node_modules root avoid it.
      config.snapshot = {
        ...config.snapshot,
        module: { timestamp: true, hash: true },
        resolve: { timestamp: true, hash: true },
      };
      config.resolve = {
        ...config.resolve,
        modules: [path.join(projectRoot, "node_modules"), "node_modules"],
      };
    }
    return config;
  },
};

export default nextConfig;
