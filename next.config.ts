import type { NextConfig } from "next";

const csp = ["default-src 'self'", `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "connect-src 'self' blob:" + (process.env.NODE_ENV === "development" ? " ws:" : ""), "font-src 'self'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'"].join("; ");
const nextConfig: NextConfig = {
  poweredByHeader: false,
  redirects: async () => [{ source: "/login", destination: "/admin", permanent: false }],
  experimental: { serverActions: { bodySizeLimit: "4.4mb" } }, // photos, already shrunk in the browser
  headers: async () => [{ source: "/:path*", headers: [
    { key: "Content-Security-Policy", value: csp }, { key: "X-Content-Type-Options", value: "nosniff" }, { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }] }],
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
};
export default nextConfig;
