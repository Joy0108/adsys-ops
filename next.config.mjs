/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // PGlite ships a wasm + fs bundle that must stay external on the server.
  serverExternalPackages: ["@electric-sql/pglite", "@slack/bolt", "postgres"],
  eslint: {
    // Don't block local dev/builds on lint; we lint separately.
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
};

export default nextConfig;
