/**
 * The site's own address for links the server hands out: Stripe's return pages, links in
 * emails, the job sheet's QR code. Read when the app runs, not when it's built.
 *
 * `process.env.NEXT_PUBLIC_SITE_URL` written out literally is inlined at build time, and one
 * image runs on both staging and production (built with https://onepac.shop), so staging would
 * send customers back to the live shop. Order of precedence:
 *   1. APP_URL (server env): overrides, e.g. a temporary staging address before its DNS exists
 *   2. NEXT_PUBLIC_SITE_URL as set in the server's env file at runtime
 *   3. the build-time NEXT_PUBLIC_SITE_URL, then localhost (development)
 * SEO (canonical tags, sitemap) deliberately keeps the build-time production address.
 */
export function appUrl(env: Record<string, string | undefined> = process.env): string {
  const runtimeSiteKey = "NEXT_PUBLIC_SITE_URL"; // read through a variable: never inlined
  const url =
    env.APP_URL || env[runtimeSiteKey] || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return url.replace(/\/+$/, "");
}
