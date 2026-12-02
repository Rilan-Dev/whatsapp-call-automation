import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Pin the standalone-output root to THIS project directory. Without it,
  // Next.js infers a workspace root from any ancestor directory that has a
  // lockfile (package-lock.json / bun.lock / .git). The publish pipeline
  // clones the repo into a subdirectory of a machine that has lockfiles
  // further up, so the inferred root was the parent workspace and the
  // standalone server landed at .next/standalone/<clone-name>/server.js
  // instead of .next/standalone/server.js - the `start` script then failed
  // with "Module not found" and publishing broke. Pinning the root keeps
  // the output layout stable no matter where the repo is built.
  outputFileTracingRoot: process.cwd(),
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
