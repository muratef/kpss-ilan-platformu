import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Üst dizindeki package-lock.json nedeniyle oluşan workspace root uyarısını önler
  outputFileTracingRoot: path.join(__dirname),
};

export default nextConfig;
