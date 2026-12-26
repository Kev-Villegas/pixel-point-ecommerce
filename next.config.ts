import type { NextConfig } from "next";

import withBundleAnalyzer from "@next/bundle-analyzer";

const bundleAnalyzer = withBundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/banner/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
  images: {
    // Las imágenes no pasan por el optimizador de Vercel (ver AppImage.tsx).
    loader: "custom",
    // Pocos anchos: cada uno es una transformación distinta en Cloudinary.
    deviceSizes: [640, 1080],
    imageSizes: [96, 192, 384],
  },
  compiler: {
    emotion: false,
    styledComponents: false,
    reactRemoveProperties: false,
    removeConsole: false,
  },
};

export default bundleAnalyzer(nextConfig);
