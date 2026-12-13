import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

initOpenNextCloudflareForDev({ configPath: "./freebuff.wrangler.jsonc" });

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: [
    "9ktapyzz6a-3000.agent37.app",
    "*.agent37.app",
    "*.freebuff.site",
  ],
  eslint: { ignoreDuringBuilds: true },
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
  },
  async redirects() {
    return [{ source: "/gold-rates", destination: "/metal-rates", permanent: false }];
  },
};

export default nextConfig;
