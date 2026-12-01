import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { readFileSync } from "fs";
import { join } from "path";

// Locales and defaultLocale are defined via `i18n/routing.ts` (next-intl v4)
const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

// Read version from package.json
const packageJson = JSON.parse(readFileSync(join(process.cwd(), "packages/underverse/package.json"), "utf-8"));

const nextConfig: NextConfig = {
  /* config options here */
  output: "standalone",
  env: {
    NEXT_PUBLIC_NPM_VERSION: packageJson.version,
    NEXT_PUBLIC_NPM_PACKAGE: packageJson.name,
  },
  images: {
    // Allow bypassing the Image Optimizer in environments where
    // a reverse proxy (nginx) serves images directly. Set env
    // NEXT_IMAGE_UNOPTIMIZED=true in production to avoid optimizer
    // fetching failures when files are missing or Content-Type issues occur.
    unoptimized: process.env.NEXT_IMAGE_UNOPTIMIZED === "true",
    remotePatterns: [
      {
        protocol: "https",
        hostname: "platform-lookaside.fbsbx.com",
      },
      {
        protocol: "https",
        hostname: "picsum.photos",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
    ],
    qualities: [50, 75, 80, 90, 100],
  },
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "@tiptap/core",
      "@tiptap/react",
      "@tiptap/pm",
      "overlayscrollbars",
    ],
  },
  webpack: (config, { isServer }) => {
    // Configure for FFmpeg WASM
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
    }

    // Local aliases to use the in-repo package and subpaths during docs build
    config.resolve.alias = {
      ...config.resolve.alias,
      ["@underverse-ui/underverse/ueditor"]: join(process.cwd(), "packages/underverse/src/components/UEditor/index.ts"),
      ["@underverse-ui/underverse/data-table"]: join(process.cwd(), "packages/underverse/src/components/DataTable/index.ts"),
      ["@underverse-ui/underverse/calendar-timeline"]: join(process.cwd(), "packages/underverse/src/components/CalendarTimeline.tsx"),
      ["@underverse-ui/underverse"]: join(process.cwd(), "packages/underverse/src/index.ts"),
    };

    // Handle WASM files
    config.experiments = {
      ...config.experiments,
      asyncWebAssembly: true,
    };

    return config;
  },
  // Add headers for WASM and SharedArrayBuffer
  async headers() {
    return [
      {
        // Exclude static images from CORS restrictions
        source: "/images/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/((?!images).*)",
        // No Cross-Origin-Embedder-Policy: nothing needs cross-origin isolation, and
        // `require-corp` blocks the sticker CDN and demo avatars that send no CORP header.
        headers: [{ key: "Cross-Origin-Opener-Policy", value: "same-origin" }],
      },
      {
        // Long-cache FFmpeg WASM assets to reduce bandwidth
        source: "/ffmpeg/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
          // Explicit wasm mime is generally handled by Next, but safe to include CORP
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
