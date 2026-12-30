import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// Preserve deployment environment and app-local overrides.
const rootFile = path.resolve(process.cwd(), "../../.env.local");
if (
  !process.env.VERCEL &&
  !process.env.CI &&
  !process.env.STRATA_TEST_ISOLATED &&
  existsSync(rootFile)
)
  process.loadEnvFile(rootFile);
if (process.env.NEXT_PUBLIC_APP_URL) process.env.NEXTAUTH_URL ??= process.env.NEXT_PUBLIC_APP_URL;
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.resolve(process.cwd(), "../.."),
  outputFileTracingIncludes: { "/api/workspaces/*/search": ["./.semantic/**/*"] },
  poweredByHeader: false,
  webpack(config, { isServer }) {
    // Keep the SDK's browser-ready ES modules intact. SWC lowering the
    // nested arrow in ErrorInfo's constructor would lose its super binding.
    if (!isServer) {
      type Rule = {
        oneOf?: Rule[];
        rules?: Rule[];
        loader?: string;
        exclude?: unknown;
        use?: { loader?: string }[];
      };
      const skip = (rules: Rule[]) => {
        for (const r of rules) {
          if (!r || typeof r !== "object") continue;
          if (r.oneOf) skip(r.oneOf);
          if (r.rules) skip(r.rules);
          if (
            r.loader?.includes("next-swc-loader") ||
            (Array.isArray(r.use) && r.use.some((x) => x?.loader?.includes("next-swc-loader")))
          )
            r.exclude = [...(r.exclude ? [r.exclude] : []), /node_modules[\\/]@ably[\\/]pubsub-(device|core)[\\/]dist/];
        }
      };
      skip(config.module.rules);
    }
    return config;
  },
  transpilePackages: [
    "@strata/contracts",
    "@strata/domain",
    "@strata/authz",
    "@strata/db",
    "@strata/ai",
    "@strata/fixtures",
    "@strata/evals",
    "@strata/ui",
  ],
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        source: "/api/(.*)",
        headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }],
      },
      {
        source: "/w/(.*)",
        headers: [{ key: "Cache-Control", value: "private, no-store, max-age=0" }],
      },
    ];
  },
};

export default nextConfig;
