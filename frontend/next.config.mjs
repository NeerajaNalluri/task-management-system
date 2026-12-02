/** @type {import('next').NextConfig} */

// The browser calls /api/... on this same website, and Next.js forwards it to the backend.
// That gives ONE address for everything (and no CORS). Inside docker the backend is
// http://backend:5000; on your PC (npm run dev) it is http://localhost:5000.
const BACKEND_INTERNAL_URL = (process.env.BACKEND_INTERNAL_URL || "http://localhost:5000").replace(/\/$/, "");

const nextConfig = {
  agentRules: false, // don't generate AGENTS.md
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${BACKEND_INTERNAL_URL}/api/:path*` }];
  },
};

export default nextConfig;
