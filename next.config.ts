import os from "node:os";
import type { NextConfig } from "next";

function resolveAllowedDevOrigins(): string[] {
  const origins = new Set<string>([
    "127.0.0.1",
    "192.168.*.*",
    "10.*.*.*",
    "*.local",
    "*.trycloudflare.com",
    "*.ngrok-free.app",
  ]);

  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries ?? []) {
      if (entry.family === "IPv4" && !entry.internal && entry.address) {
        origins.add(entry.address);
      }
    }
  }

  const extra = process.env.DEV_ALLOWED_ORIGINS;
  if (extra) {
    for (const item of extra.split(",")) {
      const trimmed = item.trim();
      if (trimmed) {
        origins.add(trimmed);
      }
    }
  }

  return Array.from(origins);
}

const nextConfig: NextConfig = {
  allowedDevOrigins: resolveAllowedDevOrigins(),
  experimental: {
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "image.tmdb.org",
        pathname: "/**",
      },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
