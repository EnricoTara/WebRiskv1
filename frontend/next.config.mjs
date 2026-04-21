/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Standalone output = siap Docker/Cloud Run
  output: 'standalone',
  // Disable ESLint during build (optional — biar faster di CI)
  eslint: {
    ignoreDuringBuilds: false,
  },
};

export default nextConfig;
