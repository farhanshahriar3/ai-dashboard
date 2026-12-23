import { PHASE_PRODUCTION_BUILD } from "next/constants.js";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
};

export default function config(phase) {
  // Every page needs these. Stopping the build keeps the last working
  // deployment online instead of publishing a site where every page fails.
  if (phase === PHASE_PRODUCTION_BUILD) {
    const missing = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"].filter(
      (name) => !process.env[name]
    );
    if (missing.length > 0) {
      throw new Error(`Set these environment variables before building: ${missing.join(", ")}`);
    }
  }
  return nextConfig;
}
