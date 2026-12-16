import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  // Read from disk when drawing, so they must ship with the server function.
  outputFileTracingIncludes: {
    "/api/draw": ["./docs/object-style-guide.md", "./docs/object-style-example.png"],
  },
  // Small versions of generated pictures, for the menu of previous ones.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com", pathname: "/drawings/**" },
    ],
  },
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
