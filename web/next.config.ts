import type { NextConfig } from "next";

// NEXT_PUBLIC_DEMO=1 builds the no-sign-in demo as static files (see scripts/build-demo.sh):
// the API runs in the browser on sample data, so it can be hosted anywhere, like GitHub Pages.
const DEMO = process.env.NEXT_PUBLIC_DEMO === "1";
const stub = { browser: "./demo/node-stubs.ts" };

const nextConfig: NextConfig = {
  // google-auth-library pulls in Node-only modules; keep it out of the bundle.
  serverExternalPackages: ["google-auth-library"],
  turbopack: {
    resolveAlias: DEMO
      ? {
          "@demo-router": "./demo/router.ts",
          "google-auth-library": stub,
          "node:crypto": stub,
          "node:fs": stub,
          "node:path": stub,
        }
      : { "@demo-router": "./demo/off.ts" },
  },
  ...(DEMO && {
    output: "export",
    trailingSlash: true,
    basePath: process.env.DEMO_BASE_PATH ?? "",
    images: { unoptimized: true },
  }),
};

export default nextConfig;
