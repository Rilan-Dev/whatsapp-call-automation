import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  // The public preview gateway (space-z.ai) 301-redirects /dashboard to
  // /dashboard/ (adds a trailing slash). Next.js by default 308-redirects
  // /dashboard/ back to /dashboard (removes it), which turns into an
  // infinite redirect loop ("redirected you too many times"). Serving both
  // forms directly kills the loop regardless of what the proxy does.
  skipTrailingSlashRedirect: true,
  allowedDevOrigins: [
    "preview-chat-6d59f501-dbe1-455a-9a94-e4761958cffb.space-z.ai",
    "*.space-z.ai",
  ],
};

export default nextConfig;
