import type { NextRequest } from "next/server";

/** Server-side half of the sign-in: the token lives in a cookie that page scripts cannot read. */
const live = process.env.NODE_ENV === "production";
export const SESSION_COOKIE = live ? "__Host-placein-console" : "placein_console";
export const SESSION_COOKIE_OPTIONS = { httpOnly: true, secure: live, sameSite: "strict", path: "/" } as const;

/** Address of the API without its "/v1", which the setting may or may not include. */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000").replace(/\/$/, "").replace(/\/v1$/, "");

/** True when the request came from one of our own pages. Other sites must not be able to act for a signed-in person. */
export function isSameOrigin(request: NextRequest) {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  try {
    return Boolean(origin && host) && new URL(origin as string).host === host;
  } catch {
    return false;
  }
}

/** Seconds until the token expires. The API checks the signature; this only sets the cookie's lifetime. */
export function secondsLeft(token: string) {
  try {
    const { exp } = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    return Math.max(0, Math.floor(Number(exp) - Date.now() / 1000)) || 0;
  } catch {
    return 0;
  }
}

export const refuse = (status: number, message: string) => Response.json({ message }, { status });
