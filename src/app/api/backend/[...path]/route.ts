import type { NextRequest } from "next/server";
import { API_URL, isSameOrigin, refuse, SESSION_COOKIE } from "@/lib/session-server";

const PREFIX = "/api/backend/";
const base = new URL(`${API_URL}/`);

/** Passes a signed-in request to the API, adding the token from the cookie. */
async function forward(request: NextRequest) {
  if (request.method !== "GET" && !isSameOrigin(request)) return refuse(403, "Not allowed from another site.");
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return refuse(401, "Sign in again.");

  const target = new URL(base.pathname + request.nextUrl.pathname.slice(PREFIX.length) + request.nextUrl.search, base);
  // The token only ever goes to our own API.
  if (target.origin !== base.origin || !target.pathname.startsWith(`${base.pathname}v1/`)) return refuse(404, "Not found.");

  const headers = new Headers({ Authorization: `Bearer ${token}` });
  for (const name of ["content-type", "accept", "user-agent"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  let reply: Response;
  try {
    reply = await fetch(target, {
      method: request.method,
      headers,
      body: request.body,
      cache: "no-store",
      redirect: "manual",
      signal: request.signal,
      ...(request.body ? { duplex: "half" } : {}),
    } as RequestInit);
  } catch {
    return refuse(502, "Could not reach PlaceIn. Try again in a moment.");
  }
  // Nothing passed through here may run as a page of this site.
  const out = new Headers({ "Cache-Control": "no-store", "Content-Security-Policy": "default-src 'none'; sandbox", "X-Content-Type-Options": "nosniff" });
  for (const name of ["content-type", "content-disposition", "retry-after"]) {
    const value = reply.headers.get(name);
    if (value) out.set(name, value);
  }
  return new Response(reply.body, { status: reply.status, headers: out });
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
