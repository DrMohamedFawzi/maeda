import type { NextConfig } from "next";

const supabase = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || "http://localhost:54321");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  images: {
    remotePatterns: [
      {
        protocol: supabase.protocol === "https:" ? "https" : "http",
        hostname: supabase.hostname,
        port: supabase.port,
        pathname: "/storage/v1/object/public/menu-images/**",
      },
    ],
  },
  headers: async () => [
    { source: "/:path*", headers: securityHeaders },
    // رمز التتبع والدعوة في الرابط: لا يخرج في Referer
    { source: "/o/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
    { source: "/invite/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
  ],
};

export default config;
