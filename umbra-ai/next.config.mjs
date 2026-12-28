/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Native / heavy server-only packages are loaded from node_modules at runtime.
  serverExternalPackages: ["node-llama-cpp", "nodemailer", "unpdf"],
  experimental: {
    serverActions: { bodySizeLimit: "1mb" },
  },
};
export default nextConfig;
