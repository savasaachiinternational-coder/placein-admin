import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { API_URL, isSameOrigin, refuse, secondsLeft, SESSION_COOKIE, SESSION_COOKIE_OPTIONS } from "@/lib/session-server";

/** Keeps the token from a successful sign-in in the cookie. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return refuse(403, "Not allowed from another site.");
  const body = await request.json().catch(() => null);
  const token = body?.accessToken;
  const maxAge = typeof token === "string" && token.length < 3500 ? secondsLeft(token) : 0;
  if (!maxAge) return refuse(400, "That sign-in is not valid.");
  (await cookies()).set(SESSION_COOKIE, token, { ...SESSION_COOKIE_OPTIONS, maxAge });
  return Response.json({ ok: true });
}

/** Signs out: ends the session on the API, then clears the cookie. */
export async function DELETE(request: NextRequest) {
  if (!isSameOrigin(request)) return refuse(403, "Not allowed from another site.");
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await fetch(`${API_URL}/v1/api/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5000),
    }).catch(() => null);
  }
  store.set(SESSION_COOKIE, "", { ...SESSION_COOKIE_OPTIONS, maxAge: 0 });
  return Response.json({ ok: true });
}
