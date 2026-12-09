import type { NextConfig } from "next";

// ponytail: cacheComponents off — every page reads the live SQLite file per request.
const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  devIndicators: false, // keep the demo screen clean
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
