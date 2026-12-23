const root = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000").replace(/\/$/, "");
export const API = root.endsWith("/v1") ? root : `${root}/v1`;

export type Profile = {
  id: string;
  email: string;
  name: string;
  kind: "staff" | "agency";
  role: string;
  financeAccess: boolean;
  agencyId: string | null;
  agencyName: string | null;
    permissions: {
    canCreateListings: boolean;
    canUploadReels: boolean;
    canManageEnquiries: boolean;
    canViewProjects: boolean;
    canBookAppointments: boolean;
    canViewReports: boolean;
    publishRequiresApproval: boolean;
  } | null;
};

export type Session = { user: Profile };
/** The API's answer to a sign-in. The token goes straight into a cookie that scripts cannot read. */
export type SignIn = Session & { accessToken: string };

export function loadSession(): Session | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("placein-session");
  if (!raw) return null;
  try {
    const session = JSON.parse(raw);
    if (!session?.accessToken && session?.user?.id &&
        ["staff", "agency"].includes(session.user.kind)) return { user: session.user };
  } catch {
    // A damaged saved session should return to sign-in, not crash the app.
  }
  localStorage.removeItem("placein-session");
  return null;
}

let signingOut: Promise<unknown> = Promise.resolve();

export async function startSession({ accessToken, user }: SignIn): Promise<Session> {
  await signingOut;
  const saved = await fetch("/api/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accessToken }),
  }).catch(() => { throw new Error(OFFLINE); });
  if (!saved.ok) throw new Error("Could not sign you in. Try again in a moment.");
  localStorage.setItem("placein-session", JSON.stringify({ user }));
  return { user };
}

/** Ends the session on the server and clears the cookie. */
export function endSession() {
  localStorage.removeItem("placein-session");
  signingOut = fetch("/api/session", { method: "DELETE", keepalive: true }).catch(() => null);
  return signingOut;
}

const credentialPaths = ["/api/auth/login", "/api/auth/forgot-password", "/api/auth/reset-password", "/api/auth/accept-invite", "/api/auth/invitation"];

/** Fired when the server no longer accepts the saved sign-in. The console then asks for the password again. */
export const SESSION_EXPIRED = "placein:session-expired";

/** Signed-in requests go through this site's server, which adds the token from the cookie. */
const SIGNED_IN = "/api/backend/v1";

function reportStatus(status: number, usedSavedSession: boolean) {
  if (status === 401 && usedSavedSession) window.dispatchEvent(new Event(SESSION_EXPIRED));
}

function parseJson(text: string) {
  try { return text ? JSON.parse(text) : null; } catch { return undefined; }
}

/** Proxies answer with HTML pages, so anything that is not our own JSON message gets a plain explanation. */
function failureMessage(status: number, data: any) {
  const message = Array.isArray(data?.message) ? data.message.join(" ") : data?.message;
  if (status === 413) return "That file is too large to upload.";
  if (status >= 500) return "PlaceIn is having trouble right now. Try again in a moment.";
  if (message) return String(message);
  if (status === 429) return "Too many requests. Wait a few minutes and try again.";
  return `Request failed (${status}).`;
}

const OFFLINE = "Could not reach PlaceIn. Check your connection and try again.";

type ApiOptions = { method?: string; body?: unknown; token?: string };

/** Changes that are still being sent. A repeated click joins the first request instead of sending another. */
const inFlight = new Map<string, Promise<any>>();

export function api(path: string, options: ApiOptions = {}): Promise<any> {
  const method = options.method || "GET";
  if (method === "GET") return request(path, options);
  const key = `${method} ${path} ${options.token || ""} ${JSON.stringify(options.body) ?? ""}`;
  const current = inFlight.get(key);
  if (current) return current;
  const sent = request(path, options).finally(() => inFlight.delete(key));
  inFlight.set(key, sent);
  return sent;
}

async function request(path: string, options: ApiOptions) {
  const signingIn = credentialPaths.some((item) => path === item || path.startsWith(`${item}?`));
  const signedIn = !signingIn && options.token === undefined && Boolean(loadSession());
  const response = await fetch(`${signedIn ? SIGNED_IN : API}${path}`, {
    method: options.method || "GET",
    headers: {
      ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  }).catch(() => { throw new Error(OFFLINE); });
  const data = parseJson(await response.text());
  if (!response.ok) {
    reportStatus(response.status, signedIn);
    throw new Error(failureMessage(response.status, data));
  }
  if (data === undefined) throw new Error("PlaceIn sent an unexpected reply. Try again in a moment.");
  return data;
}

export function uploadFile(file: File, onProgress?: (ratio: number) => void) {
  return new Promise<{ url: string; size: number; originalName: string }>((resolve, reject) => {
    const body = new FormData();
    body.append("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${SIGNED_IN}/api/uploads`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total);
    };
    xhr.onload = () => {
      const data = parseJson(xhr.responseText);
      if (xhr.status < 200 || xhr.status >= 300) {
        reportStatus(xhr.status, true);
        reject(new Error(failureMessage(xhr.status, data)));
        return;
      }
      const url = String(data?.url || "");
      resolve({
        url: url.startsWith("http") ? url : `${API}${url}`,
        size: Number(data?.size || file.size),
        originalName: String(data?.originalName || file.name),
      });
    };
    xhr.onerror = () => reject(new Error(OFFLINE));
    xhr.send(body);
  });
}

export async function downloadCsv(kind: string) {
  const response = await fetch(`${SIGNED_IN}/api/exports/${kind}`).catch(() => { throw new Error(OFFLINE); });
  if (!response.ok) {
    reportStatus(response.status, true);
    throw new Error(failureMessage(response.status, parseJson(await response.text())));
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${kind}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
