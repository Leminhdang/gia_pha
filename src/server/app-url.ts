import { headers } from "next/headers";

const local = (url: string) =>
  /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)(:|\/|$)/i.test(url);

/**
 * Public origin from deployment settings only. Used for emailed links, which
 * must never depend on request headers.
 */
export function appUrl() {
  const set = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  if (set && !local(set)) return set;
  const { VERCEL_ENV, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
  if (VERCEL_ENV === "production" && VERCEL_PROJECT_PRODUCTION_URL)
    return "https://" + VERCEL_PROJECT_PRODUCTION_URL;
  return set || "http://localhost:3000";
}

/**
 * Origin for links shown back to the signed-in user: falls back to the address
 * they are browsing when no public origin is configured.
 */
export async function shareUrl() {
  const url = appUrl();
  if (!local(url)) return url;
  const sent = await headers();
  const first = (name: string) => sent.get(name)?.split(",")[0].trim();
  const host = first("x-forwarded-host") || first("host");
  if (!host) return url;
  const protocol =
    first("x-forwarded-proto") || (local("http://" + host) ? "http" : "https");
  return protocol + "://" + host;
}
