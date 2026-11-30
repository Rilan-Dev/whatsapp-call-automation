import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  allowedDevOrigins: [
    "preview-chat-6d59f501-dbe1-455a-9a94-e4761958cffb.space-z.ai",
    "*.space-z.ai",
  ],
};

export default nextConfig;
