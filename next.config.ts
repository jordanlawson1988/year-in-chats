import type { NextConfig } from "next";

// Static export: the whole app is HTML, CSS and JS files. There is no server code,
// so nothing a visitor does can be stored. Cache Components and Partial Prefetching
// are not supported with `output: "export"`, so they stay off.
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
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
