/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Allow large video uploads through Server Actions is not used; uploads go via
  // a route handler that streams the request body straight to disk.
  experimental: {
    // route handlers have no hard body-size cap, but bump just in case a proxy reads it
  },
};

export default nextConfig;
