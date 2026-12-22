"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Icons } from "./icons";
import { api, downloadCsv, loadSession, saveSession, uploadFile, type Session } from "./lib/api";
import { emailError, phoneError, priceError, requiredText } from "./lib/checks";
import { Avatar, Badge, Bars, ConfirmDialog, Field, Gate, Icon, Metric, Metrics, Note, Page, Pager, Select, Table, Tabs, Thumb, Who, day, money, pretty, tone, when } from "./ui";

import { routeFor, viewForPath, type View } from "./lib/routes";

type QueryState = { loading: boolean; error: string; data: any };
type Go = (view: View, id?: string) => void;
type Notify = (message: string, undo?: () => Promise<void>) => void;

const agencyNav = [
  { label: "Dashboard", view: "dashboard", icon: "LayoutDashboard" },
  { label: "My agency", view: "agency", icon: "Building2", lead: true },
  { label: "Properties", view: "properties", icon: "House" },
  { label: "Reels", view: "reels", icon: "Clapperboard" },
  { label: "Projects", view: "projects", icon: "BriefcaseBusiness" },
  { label: "Enquiries", view: "enquiries", icon: "MessageSquareText" },
  { label: "Appointments", view: "appointments", icon: "CalendarDays" },
  { label: "Offers", view: "offers", icon: "CircleDollarSign" },
  { label: "Outcomes", view: "outcomes", icon: "Flag" },
  { label: "Insights", view: "insights", icon: "ChartNoAxesCombined" },
  { label: "Audience", view: "audience", icon: "Users" },
  { label: "Team", view: "team", icon: "UserRoundCog" },
  { label: "Support", view: "tickets", icon: "LifeBuoy" },
  { label: "Approvals", view: "approvals", icon: "BadgeCheck" },
  { label: "Settings", view: "settings", icon: "Settings" },
] as const;

// Screens that only make sense once an agent belongs to an agency.
const agencyOnlyViews: string[] = ["team", "approvals", "settings"];

const officeNav = [
  { label: "Dashboard", view: "dashboard", icon: "LayoutDashboard" },
  { label: "Agencies", view: "agencies", icon: "Building2", section: "AGENCIES" },
  { label: "Agents", view: "agents", icon: "Users" },
  { label: "Properties", view: "properties", icon: "House" },
  { label: "Reported outcomes", view: "outcomes", icon: "ChartNoAxesCombined" },
  { label: "Media", view: "reels", icon: "Image" },
  { label: "Moderation", view: "approvals", icon: "ShieldCheck" },
  { label: "Users", view: "users", icon: "UsersRound", section: "FREE USERS" },
  { label: "Buyer activity", view: "offers", icon: "Activity" },
  { label: "Connections", view: "enquiries", icon: "Share2" },
  { label: "Appointments", view: "appointments", icon: "CalendarDays" },
  { label: "App analytics", view: "analytics", icon: "ChartNoAxesCombined" },
  { label: "Countries", view: "countries", icon: "Globe2" },
  { label: "Subscriptions", view: "subscriptions", icon: "CreditCard", section: "OPERATIONS" },
  { label: "Payments", view: "invoices", icon: "Coins" },
  { label: "Support", view: "tickets", icon: "LifeBuoy" },
  { label: "Staff & access", view: "staff", icon: "UserCog" },
  { label: "Settings", view: "settings", icon: "Settings" },
  { label: "Notifications", view: "notifications", icon: "Bell" },
  { label: "Platform health", view: "health", icon: "HeartPulse" },
] as const;

const screens: { id: string; view: View; office: boolean; label: string }[] = [
  ["A01 Dashboard", "dashboard", false], ["A02 Properties directory", "properties", false], ["A03 Add property — Details", "wizard", false],
  ["A04 Add property — Location", "wizard", false], ["A05 Add property — Media", "wizard", false], ["A06 Add property — Review", "wizard", false],
  ["A07 Property workspace", "property", false], ["A08 Reels library", "reels", false], ["A09 Upload reel", "upload", false],
  ["A10 Projects directory", "projects", false], ["A11 Project workspace", "project", false], ["A12 Team directory", "team", false],
  ["A13 Agent profile & permissions", "agent", false], ["A14 Enquiries", "enquiries", false], ["A15 Approval queue", "approvals", false],
  ["A16 Agency settings", "settings", false], ["A17 Sign in", "dashboard", false], ["A18 Password recovery", "dashboard", false], ["A19 Accept invitation", "dashboard", false],
  ["A20 Appointments", "appointments", false], ["A21 Performance analytics", "insights", false],
  ["A22 Audience & engagement", "audience", false],
  ["H01 Platform overview", "dashboard", true], ["H02 Agencies directory", "agencies", true], ["H03 Agency profile", "agency", true],
  ["H04 Agents directory", "agents", true], ["H05 Agent profile", "agent", true], ["H06 Properties directory", "properties", true],
  ["H07 Property details & activity", "property", true], ["H08 Reported outcomes", "outcomes", true], ["H09 Reels and videos", "reels", true],
  ["H10 Approvals and moderation", "approvals", true], ["H11 Free users directory", "users", true], ["H12 User profile", "user", true],
  ["H13 Buyer activity and offers", "offers", true], ["H14 Enquiries and connections", "enquiries", true], ["H15 Appointments overview", "appointments", true],
  ["H16 App analytics", "analytics", true], ["H17 Country performance", "countries", true], ["H18 Subscriptions", "subscriptions", true],
  ["H19 Payments and overdue", "invoices", true], ["H20 Support tickets", "tickets", true], ["H21 Staff and audit", "staff", true],
  ["H22 Platform settings", "settings", true], ["H23 Notifications", "notifications", true], ["H24 Platform health", "health", true],
].map(([id, view, office]) => ({ id: String(id), view: view as View, office: Boolean(office), label: String(id) }));

function screenLabel(staff: boolean, agency: string, office: string) {
  return staff ? `${office} / 24` : `${agency} / 22`;
}



// Last response per API path. Revisiting a screen shows this at once and refreshes in the background.
const queryCache = new Map<string, any>();

function useQuery(path: string | null) {
  const [state, setState] = useState<QueryState & { path: string | null }>(() => {
    const cached = path ? queryCache.get(path) : undefined;
    return { loading: Boolean(path) && cached === undefined, error: "", data: cached ?? null, path };
  });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return;
    let live = true;
    const cached = queryCache.get(path);
    setState((current) => cached !== undefined ? { loading: false, error: "", data: cached, path } : current.path === path && current.data ? { ...current, error: "" } : { loading: true, error: "", data: null, path });
    api(path).then((data) => { queryCache.set(path, data); if (live) setState({ loading: false, error: "", data, path }); })
      .catch((error: Error) => { if (live) setState({ loading: false, error: error.message, data: null, path }); });
    return () => { live = false; };
  }, [path, tick]);
  const cachedNow = path ? queryCache.get(path) : undefined;
  const ready = state.path === path ? state : { loading: Boolean(path) && cachedNow === undefined, error: "", data: cachedNow ?? null };
  return { loading: ready.loading, error: ready.error, data: ready.data, reload: () => setTick((value) => value + 1) };
}

function useUrlList(keys: string[]) {
  const keyId = keys.join("|");
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(keys.map((key) => [key, ""])));
  const [ready, setReady] = useState(false);
  const hydrated = useRef(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    hydrated.current = false;
    setValues(Object.fromEntries(keys.map((key) => [key, params.get(key) || ""])));
    setReady(true);
  }, [keyId]);
  useEffect(() => {
    if (!ready) return;
    if (!hydrated.current) {
      hydrated.current = true;
      return;
    }
    const params = new URLSearchParams(window.location.search);
    for (const [name, item] of Object.entries(values)) {
      if (!item) params.delete(name);
      else params.set(name, item);
    }
    const query = params.toString();
    const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}`;
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) window.history.replaceState(null, "", nextUrl);
  }, [values, ready]);
  function setValue(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value, ...(key === "page" ? {} : { page: "1" }) }));
  }
  function clear() {
    setValues(Object.fromEntries(keys.map((key) => [key, ""])));
  }
  return { values, setValue, clear, ready };
}

function usePageTitle(title: string) {
  useEffect(() => {
    const apply = () => {
      const nodes = document.querySelectorAll("title");
      if (nodes.length === 1 && document.title === title) return;
      nodes.forEach((node, index) => { if (index > 0) node.remove(); });
      if (document.title !== title) document.title = title;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [title]);
}

function useAllRows(path: string | null) {
  const cacheKey = path ? `all:${path}` : null;
  const [state, setState] = useState<QueryState & { path: string | null }>(() => {
    const cached = cacheKey ? queryCache.get(cacheKey) : undefined;
    return { loading: Boolean(path) && cached === undefined, error: "", data: cached ?? null, path };
  });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path || !cacheKey) return;
    let live = true;
    const cached = queryCache.get(cacheKey);
    setState((current) => cached !== undefined ? { loading: false, error: "", data: cached, path } : current.path === path && current.data ? { ...current, error: "" } : { loading: true, error: "", data: null, path });
    const join = path.includes("?") ? "&" : "?";
    (async () => {
      const first = await api(`${path}${join}page=1&pageSize=100`);
      const rows = [...(first.data || [])];
      const pages = Math.min(50, Number(first.pageCount) || 1);
      for (let page = 2; page <= pages && live; page += 1) {
        const next = await api(`${path}${join}page=${page}&pageSize=100`);
        rows.push(...(next.data || []));
      }
      const data = { ...first, data: rows };
      queryCache.set(cacheKey, data);
      if (live) setState({ loading: false, error: "", data, path });
    })().catch((error: Error) => { if (live) setState({ loading: false, error: error.message, data: null, path }); });
    return () => { live = false; };
  }, [path, cacheKey, tick]);
  const cachedNow = cacheKey ? queryCache.get(cacheKey) : undefined;
  const ready = state.path === path ? state : { loading: Boolean(path) && cachedNow === undefined, error: "", data: cachedNow ?? null };
  return { loading: ready.loading, error: ready.error, data: ready.data, reload: () => setTick((value) => value + 1) };
}

function Head({ code, title, sub, children, crumb }: { code?: string; title: string; sub?: string; children?: React.ReactNode; crumb?: React.ReactNode }) {
  usePageTitle(`${title} · PlaceIn`);
  return <Page code={code} title={title} sub={sub} actions={children} crumb={crumb} />;
}

function AgencyRequestDialog({ onClose }: { onClose: () => void }) {
  const blank = { contactName: "", email: "", password: "", phone: "", name: "", countryCode: "", city: "", address: "", website: "", companyNumber: "", description: "" };
  const [form, setForm] = useState(blank);
  const [files, setFiles] = useState<File[]>([]);
  const [countries, setCountries] = useState<{ code: string; name: string }[]>([]);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);
  useEffect(() => {
    api("/countries").then((rows) => setCountries(Array.isArray(rows) ? rows : [])).catch(() => setCountries([]));
  }, []);
  function set(key: string, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => current[key] ? { ...current, [key]: "" } : current);
  }
  async function accountToken() {
    const email = form.email.trim().toLowerCase();
    try {
      const signedIn = await api("/auth/login", { method: "POST", token: "", body: { email, password: form.password } });
      return signedIn.accessToken as string;
    } catch (loginError) {
      const text = loginError instanceof Error ? loginError.message : "";
      if (text && !/invalid credentials|incorrect/i.test(text)) throw loginError;
    }
    try {
      const created = await api("/auth/register", { method: "POST", token: "", body: { email, password: form.password, fullName: form.contactName.trim(), phone: form.phone.trim() } });
      return created.accessToken as string;
    } catch (registerError) {
      const text = registerError instanceof Error ? registerError.message : "";
      if (/already exists/i.test(text)) throw new Error("That email already has an account. Enter its password.");
      throw registerError;
    }
  }
  async function uploadDocument(file: File, token: string) {
    const kind = file.type.startsWith("image/") ? "photo" : file.type === "application/pdf" ? "pdf" : "document";
    const presign = await api("/uploads/presign", { method: "POST", token, body: { kind, fileName: file.name, fileType: file.type, sizeBytes: file.size } });
    const uploaded = await fetch(presign.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
    if (!uploaded.ok) throw new Error("The company document could not be uploaded.");
    return String(presign.fileUrl);
  }
  async function send(event: React.FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {
      contactName: requiredText(form.contactName, "Your name"),
      email: emailError(form.email),
      password: form.password.length < 6 ? "Password must be at least 6 characters." : "",
      phone: phoneError(form.phone, form.countryCode),
      name: requiredText(form.name, "Agency name"),
      countryCode: form.countryCode ? "" : "Country is required.",
      city: requiredText(form.city, "City"),
      address: requiredText(form.address, "Address"),
      website: form.website.trim() && !/^https?:\/\//i.test(form.website.trim()) ? "Website must start with http:// or https://." : "",
      files: files.length ? "" : "Add at least one company document.",
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) { setError("Check the highlighted fields."); return; }
    setBusy(true);
    setError("");
    try {
      const token = await accountToken();
      const documentUrls = [];
      for (const file of files.slice(0, 5)) documentUrls.push(await uploadDocument(file, token));
      // The password only creates the sign-in above; the request API rejects unknown fields.
      const { password: _password, ...details } = form;
      await api("/users/me/agency-request", { method: "POST", token, body: { ...details, name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), city: form.city.trim(), address: form.address.trim(), website: form.website.trim() || undefined, companyNumber: form.companyNumber.trim() || undefined, description: form.description.trim() || undefined, contactName: form.contactName.trim(), documentUrls } });
      setDone(true);
    } catch (sendError) { setError(sendError instanceof Error ? sendError.message : "Could not send the request."); }
    finally { setBusy(false); }
  }
  function addFiles(list: FileList | null) {
    // Copy now: the input is cleared right after, which empties the live FileList.
    const picked = Array.from(list || []);
    setFiles((current) => [...current, ...picked].slice(0, 5));
    setErrors((current) => ({ ...current, files: "" }));
  }
  if (done) return <div className="modal-scrim" onMouseDown={onClose}><div className="modal request-modal request-done" role="dialog" aria-labelledby="agency-request-done" onMouseDown={(event) => event.stopPropagation()}>
    <span className="request-done-ico"><Icons.CircleCheck size={30} /></span>
    <h2 id="agency-request-done">Request sent</h2>
    <p>Head office will review {form.name.trim() || "your agency"}. Sign in with <b>{form.email.trim()}</b> once it is approved.</p>
    <button className="btn gold" type="button" onClick={onClose}>Back to sign in</button>
  </div></div>;
  const input = (key: keyof typeof blank, label: string, placeholder: string, extra: { required?: boolean; type?: string; className?: string; autoComplete?: string } = {}) =>
    <Field label={label} required={extra.required} error={errors[key]} className={extra.className}><input type={extra.type || "text"} value={form[key]} placeholder={placeholder} autoComplete={extra.autoComplete} onChange={(event) => set(key, event.target.value)} /></Field>;
  return <div className="modal-scrim" onMouseDown={() => { if (!busy) onClose(); }}><form className="modal request-modal" role="dialog" aria-modal="true" aria-labelledby="agency-request-title" noValidate onMouseDown={(event) => event.stopPropagation()} onSubmit={send}>
    <header className="request-head">
      <span className="request-ico"><Icons.Building2 size={22} /></span>
      <div><h2 id="agency-request-title">Request an agency</h2><p>This creates your sign-in. Head office reviews the company, then you sign in with this email.</p></div>
      <button type="button" className="request-close" aria-label="Close" disabled={busy} onClick={onClose}><Icons.CircleX size={20} /></button>
    </header>
    <div className="request-body">
      {error && <div className="request-alert" role="alert"><Icons.TriangleAlert size={16} /><span>{error}</span></div>}
      <section className="request-section">
        <h3><span>1</span>Your account</h3>
        <div className="request-grid">
          {input("contactName", "Your name", "Amina Yusuf", { required: true, autoComplete: "name" })}
          {input("email", "Email", "hello@harbour.com", { required: true, type: "email", autoComplete: "email" })}
          {input("password", "Password", "At least 6 characters", { required: true, type: "password", autoComplete: "new-password" })}
          {input("phone", "Phone", "+60 12 345 6789", { required: true, type: "tel", autoComplete: "tel" })}
        </div>
      </section>
      <section className="request-section">
        <h3><span>2</span>Agency details</h3>
        <div className="request-grid">
          {input("name", "Agency name", "Harbour & Co", { required: true, autoComplete: "organization" })}
          <Field label="Country" required error={errors.countryCode}><select value={form.countryCode} onChange={(event) => set("countryCode", event.target.value)}><option value="">Choose a country</option>{countries.map((country) => <option key={country.code} value={country.code}>{country.name}</option>)}</select></Field>
          {input("city", "City", "Penang", { required: true })}
          {input("address", "Address", "1 Beach Street", { required: true, autoComplete: "street-address" })}
          {input("website", "Website", "https://harbour.com", { type: "url" })}
          {input("companyNumber", "Company number", "Optional")}
          <Field label="About the company" className="full"><textarea value={form.description} placeholder="What the agency does, areas covered, team size" onChange={(event) => set("description", event.target.value)} /></Field>
        </div>
      </section>
      <section className="request-section">
        <h3><span>3</span>Verification</h3>
        <Field label="Company documents" required error={errors.files} className="full">
          <span className={`request-drop${errors.files ? " bad" : ""}`} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); addFiles(event.dataTransfer.files); }}>
            <Icons.CloudUpload size={26} />
            <b>Drop files here or <u>browse</u></b>
            <small>Business registration or licence · PDF, image or Word · up to 5 files</small>
            <input type="file" accept="application/pdf,image/*,.doc,.docx" multiple onChange={(event) => { addFiles(event.target.files); event.target.value = ""; }} />
          </span>
        </Field>
        {files.length > 0 && <ul className="request-files">{files.map((file, index) => <li key={`${file.name}-${index}`}><Icons.FileText size={16} /><span>{file.name}<small>{bytesLabel(file.size)}</small></span><button type="button" aria-label={`Remove ${file.name}`} onClick={() => setFiles((current) => current.filter((_, at) => at !== index))}><Icons.Trash2 size={15} /></button></li>)}</ul>}
      </section>
    </div>
    <footer className="request-foot">
      <small><Icons.Shield size={14} /> Reviewed by PlaceIn head office</small>
      <div className="inline-actions"><button className="btn outline" type="button" disabled={busy} onClick={onClose}>Cancel</button><button className="btn gold" type="submit" disabled={busy}>{busy ? <><Icons.LoaderCircle size={16} className="spin" /> Sending…</> : <>Send request <Icons.ArrowRight size={16} /></>}</button></div>
    </footer>
  </form></div>;
}

// An agent account with no agency cannot use the agency-request API (it is for free users), so this goes to head office as an account ticket.
function JoinAgencyDialog({ session, onClose, onSent }: { session: Session; onClose: () => void; onSent: (message: string) => void }) {
  const [agency, setAgency] = useState("");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);
  async function send(event: React.FormEvent) {
    event.preventDefault();
    const next = { agency: requiredText(agency, "Agency name"), message: requiredText(message, "Message", 3) };
    setErrors(next);
    if (next.agency || next.message) return;
    setBusy(true);
    setError("");
    try {
      const body = `${message.trim()}\n\nAgent: ${session.user.name} (${session.user.email})\nAgency to join: ${agency.trim()}`;
      await api("/api/tickets", { method: "POST", body: { subject: `Agency request: ${agency.trim()}`, category: "ACCOUNT", body, requesterType: "AGENCY", priority: "NORMAL" } });
      onSent("Request sent to PlaceIn head office. You can follow it under Support.");
    } catch (sendError) { setError(sendError instanceof Error ? sendError.message : "Could not send the request."); }
    finally { setBusy(false); }
  }
  return <div className="modal-scrim" onMouseDown={() => { if (!busy) onClose(); }}><form className="modal" role="dialog" aria-modal="true" aria-labelledby="join-agency-title" noValidate onMouseDown={(event) => event.stopPropagation()} onSubmit={send}>
    <h2 id="join-agency-title">Send an agency request</h2>
    <p>Tell head office which agency you work for. They will link your account, then Team, Approvals and Settings open for you.</p>
    {error && <div className="error-box" role="alert">{error}</div>}
    <Field label="Agency name" required error={errors.agency}><input value={agency} maxLength={120} placeholder="Harbour & Co" autoFocus onChange={(event) => { setAgency(event.target.value); setErrors((current) => ({ ...current, agency: "" })); }} /></Field>
    <Field label="Message" required error={errors.message}><textarea value={message} maxLength={2000} placeholder="Your role at the agency and who can confirm it" onChange={(event) => { setMessage(event.target.value); setErrors((current) => ({ ...current, message: "" })); }} /></Field>
    <div className="inline-actions"><button type="button" className="btn outline" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="btn gold" disabled={busy}>{busy ? "Sending…" : "Send request"}</button></div>
  </form></div>;
}

function Auth({ onSession, initialMode = "sign" }: { onSession: (session: Session) => void; initialMode?: "sign" | "recover" | "invite" }) {
  const router = useRouter();
  const mode = initialMode;
  function setMode(next: "sign" | "recover" | "invite") {
    router.push(next === "recover" ? "/password-recovery" : next === "invite" ? "/accept-invitation" : "/sign-in");
  }
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState("");
  const [token, setToken] = useState("");
  const [name, setName] = useState("");
  const authTitle = mode === "recover" ? "Reset password" : mode === "invite" ? "Accept invitation" : "Sign in";
  usePageTitle(`${authTitle} · PlaceIn`);
  useEffect(() => {
    const fromLink = new URLSearchParams(window.location.search).get("token");
    if (fromLink) setToken(fromLink);
  }, [mode]);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [freshCode, setFreshCode] = useState<{ code: string; session: Session } | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  function checkFields() {
    const next: { email?: string; password?: string } = {};
    if (mode !== "invite") next.email = email.trim() ? emailError(email) && "Enter a valid email address." : "Enter your email.";
    if ((mode === "sign" || (mode === "recover" && token)) && !password) next.password = "Enter your password.";
    setFieldErrors(next);
    return !next.email && !next.password;
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setInfo("");
    if (!checkFields()) return;
    try {
      if (mode === "sign") {
        const result = await api("/api/auth/login", { method: "POST", body: { email, password, otp: otp || undefined } });
        if (result.twoFactorCode) {
          const { twoFactorCode, ...session } = result;
          setFreshCode({ code: twoFactorCode, session });
          return;
        }
        onSession(result);
      }
      if (mode === "recover" && !token) {
        const result = await api("/api/auth/forgot-password", { method: "POST", body: { email } });
        setToken(result.resetToken || "");
        setInfo(result.resetToken ? "Local reset token is ready. Choose a new password." : result.message);
      } else if (mode === "recover") {
        await api("/api/auth/reset-password", { method: "POST", body: { token, password } });
        setMode("sign");
        setInfo("Password updated. Sign in with the new password.");
      }
      if (mode === "invite") {
        if (requiredText(name, "Name") || token.trim().length < 8 || password.length < 8) { setError("Name, the invitation token and a password of at least 8 characters are required."); return; }
        onSession(await api("/api/auth/accept-invite", { method: "POST", body: { token, name, password } }));
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Request failed"); }
  }
  return <div className="auth-screen"><div className="auth-art" style={{ backgroundImage: "linear-gradient(160deg,rgba(11,15,46,0.82) 0%,rgba(16,20,64,0.9) 55%,rgba(11,15,46,0.97) 100%),url(https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1600&q=80)" }}><div className="logo"><span className="logo-mark"><Icons.MapPin size={20} /></span><b>Place<span>In</span></b></div><h1>{mode === "invite" ? "Join Amina Properties\non PlaceIn" : "One workspace.\nEvery property.\nYour whole team."}</h1><div>{mode !== "invite" && <><p className="feature-lead">Listings, reels, enquiries and teams — managed from one beautiful workspace.</p><div className="auth-stats"><span><b>24</b>Head-office screens</span><span><b>22</b>Agency screens</span><span><b>1</b>Sign-in for every role</span></div></>}{mode === "invite" && <><div className="feature"><Icons.House /><span><b>Work together</b>Access shared projects and listings</span></div><div className="feature"><Icons.Users /><span><b>Streamlined collaboration</b>Keep your team and clients aligned</span></div><div className="feature"><Icons.ChartNoAxesCombined /><span><b>Achieve more</b>Turn opportunities into results</span></div></>}</div></div>
    <form className="auth-form" noValidate onSubmit={submit}>{mode === "invite" && <small>YOU&apos;RE INVITED</small>}<h1>{mode === "sign" ? "Sign in to PlaceIn" : mode === "recover" ? "Reset your password" : "Accept your invitation"}</h1>
      <p>{mode === "invite" ? "Agents are added from the team screen with an email and password. Sign in with that account." : "Sign in with the same admin or agent account used in the PlaceIn app. Admin opens head office. Agent opens the agency workspace."}</p>
      <div aria-live="assertive">{error && <div className="error-box" role="alert">{error}</div>}</div>{info && <div className="notice" role="status">{info}</div>}
      {mode !== "invite" && <label>Email address<input type="email" value={email} autoComplete="email" aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? "auth-email-error" : undefined} onChange={(event) => { setEmail(event.target.value); setFieldErrors((current) => ({ ...current, email: "" })); }} />{fieldErrors.email && <small id="auth-email-error" className="field-error" role="alert">{fieldErrors.email}</small>}</label>}
      {mode === "invite" && <div className="invite-info"><span>Invited email<b>From the invitation</b><small>Set by the agency owner</small></span><span>Role<b>From the invitation</b><small>Set by the agency owner</small></span><span>Assigned projects<b>From the invitation</b><small>Set by the agency owner</small></span></div>}
      {mode === "invite" && <label>Full name<input value={name} onChange={(event) => setName(event.target.value)} /></label>}
      {(mode === "invite" || mode === "recover") && <label>Invitation or reset token<input value={token} placeholder="Paste the token from the email" onChange={(event) => setToken(event.target.value)} /></label>}
      <label>{mode === "recover" && !token ? "Account email is enough for the first step" : "Password"}<span className="password-field"><input type={showPassword ? "text" : "password"} value={password} autoComplete={mode === "sign" ? "current-password" : "new-password"} aria-invalid={Boolean(fieldErrors.password)} aria-describedby={fieldErrors.password ? "auth-password-error" : undefined} onChange={(event) => { setPassword(event.target.value); setFieldErrors((current) => ({ ...current, password: "" })); }} /><button type="button" className="password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((open) => !open)}>{showPassword ? <Icons.EyeOff size={18} /> : <Icons.Eye size={18} />}</button></span>{fieldErrors.password && <small id="auth-password-error" className="field-error" role="alert">{fieldErrors.password}</small>}</label>
      {mode === "sign" && <label>Two-factor code<input value={otp} onChange={(event) => setOtp(event.target.value)} placeholder="6-digit sign-in code" inputMode="numeric" autoComplete="one-time-code" /></label>}
      {mode === "invite" && <div className="expiry"><Icons.Clock3 /><p>This invitation expires in 6 days<small>If it expires, ask the agency owner for a new invite.</small></p></div>}
      <button className="btn gold" type="submit">{mode === "sign" ? "Sign in" : mode === "invite" ? "Accept invitation" : token ? "Update password" : "Send reset token"} <Icons.ArrowRight size={16} /></button>
      {mode === "sign" && <button className="btn outline" type="button" onClick={() => setRequestOpen(true)}>Request an agency</button>}
      <div className="inline-actions"><button type="button" className="btn outline" onClick={() => setMode("sign")}>Sign in</button><button type="button" className="btn outline" onClick={() => setMode("recover")}>Password recovery</button><button type="button" className="btn outline" onClick={() => setMode("invite")}>Accept invitation</button></div>
      <div className="demo-title">Connected to the PlaceIn app backend</div><p className="muted">A listing published here is the same listing the mobile app shows. Use a real admin or agent login.</p>
    </form>
    {freshCode && <ConfirmDialog title="Save your sign-in code" body={`This code is shown once. Use ${freshCode.code} the next time you sign in.`} confirmLabel="I have saved the code" onCancel={() => onSession(freshCode.session)} onConfirm={() => onSession(freshCode.session)} />}
    {requestOpen && <AgencyRequestDialog onClose={() => setRequestOpen(false)} />}
    </div>;
}

const ConsoleContext = createContext<React.ComponentProps<typeof Screen> | null>(null);

export function ConsolePage({ view, id }: { view: View; id: string }) {
  const context = useContext(ConsoleContext);
  if (!context) return null;
  return <Screen {...context} view={view} id={id} />;
}

export default function Console({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const view = viewForPath(pathname);
  const authMode = pathname === "/password-recovery" ? "recover" : pathname === "/accept-invitation" ? "invite" : "sign";
  const authPage = ["/sign-in", "/password-recovery", "/accept-invitation"].includes(pathname);
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [country, setCountry] = useState("");
  const [wizardStep, setWizardStep] = useState(1);
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<any>(null);
  const [theme, setTheme] = useState<"light" | "dark" | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [undo, setUndo] = useState<null | (() => Promise<void>)>(null);
  const dirtyRef = useRef(false);
  const searchRef = useRef<HTMLInputElement>(null);
  function setDirty(value: boolean) { dirtyRef.current = value; }
  function confirmLeave() {
    if (!dirtyRef.current) return true;
    const ok = window.confirm("Discard changes? You have unsaved changes on this page. Choose Cancel to stay and save a draft.");
    if (ok) dirtyRef.current = false;
    return ok;
  }
  function notify(message: string, undoAction?: () => Promise<void>) {
    setNotice(message);
    setUndo(() => undoAction || null);
  }
  useEffect(() => { setSession(loadSession()); setReady(true); }, []);
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem("placein-theme"); } catch {}
    setTheme(saved === "dark" || (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light");
  }, []);
  useEffect(() => {
    if (!theme) return;
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("placein-theme", theme); } catch {}
  }, [theme]);
  useEffect(() => { setNavOpen(false); setMenuOpen(false); }, [pathname]);
  useEffect(() => {
    const onLeave = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, []);
  useEffect(() => {
    if (!session) return;
    const limit = 30 * 60 * 1000;
    let timer = window.setTimeout(() => { dirtyRef.current = false; void leave("sign"); }, limit);
    const bump = () => { window.clearTimeout(timer); timer = window.setTimeout(() => { dirtyRef.current = false; void leave("sign"); }, limit); };
    const names: Array<"pointerdown" | "keydown"> = ["pointerdown", "keydown"];
    names.forEach((name) => window.addEventListener(name, bump));
    return () => { window.clearTimeout(timer); names.forEach((name) => window.removeEventListener(name, bump)); };
  }, [session?.user.id]);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: MouseEvent) => { if (!(event.target as HTMLElement).closest(".profile-wrap")) setMenuOpen(false); };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [menuOpen]);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); searchRef.current?.focus(); }
      if (event.key === "Escape") { setMenuOpen(false); setNavOpen(false); setQuery(""); searchRef.current?.blur(); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const screenBoot = useRef(false);
  useEffect(() => {
    if (!ready || screenBoot.current) return;
    const requested = new URLSearchParams(window.location.search).get("screen");
    if (!requested) return;
    const screen = screens.find((item) => item.id === requested);
    if (!screen) return;
    screenBoot.current = true;
    if (screen.id.startsWith("A17") || screen.id.startsWith("A18") || screen.id.startsWith("A19")) {
      queryCache.clear(); saveSession(null);
      router.replace(screen.id.startsWith("A18") ? "/password-recovery" : screen.id.startsWith("A19") ? "/accept-invitation" : "/sign-in");
      setSession(null);
      return;
    }
    router.replace(routeFor(screen.view));
  }, [ready]);
  useEffect(() => {
    if (!query.trim() || !session) { setHits(null); return; }
    const timer = setTimeout(() => { api(`/api/platform/search?q=${encodeURIComponent(query)}`).then(setHits).catch(() => setHits(null)); }, 250);
    return () => clearTimeout(timer);
  }, [query, session]);
  function enter(next: Session) { queryCache.clear(); saveSession(next); setSession(next); if (authPage) router.replace("/dashboard"); setNotice(""); }
  function go(next: View, id = "") {
    if (!confirmLeave()) return;
    const base = routeFor(next, next === "wizard" || next === "upload" ? "" : id);
    const query = (next === "wizard" || next === "upload") && id ? `?edit=${encodeURIComponent(id)}` : "";
    router.push(`${base}${query}`);
    setNotice("");
    setUndo(null);
    if (next === "wizard") setWizardStep(1);
  }
  async function leave(mode: "sign" | "recover" | "invite") {
    dirtyRef.current = false;
    await api("/api/auth/logout", { method: "POST" }).catch(() => null);
    queryCache.clear(); saveSession(null);
    router.push(mode === "recover" ? "/password-recovery" : mode === "invite" ? "/accept-invitation" : "/sign-in");
    setSession(null);
  }
  async function openScreen(screenId: string) {
    const screen = screens.find((item) => item.id === screenId);
    if (!screen || !session) return;
    if (screen.id.startsWith("A17")) { await leave("sign"); return; }
    if (screen.id.startsWith("A18")) { await leave("recover"); return; }
    if (screen.id.startsWith("A19")) { await leave("invite"); return; }
    const wantsStaff = screen.office;
    const signedInStaff = session.user.kind === "staff";
    if (wantsStaff !== signedInStaff) {
      setNotice(wantsStaff ? "Sign in with an admin account to open head-office screens." : "Sign in with an agency agent to open this screen.");
      return;
    }
    setNotice("");
    router.push(routeFor(screen.view));
    if (screen.id.includes("Add property")) setWizardStep(Number(screen.id.slice(1, 3)) - 2);
  }
  if (!ready) return null;
  if (!session || authPage) return <Auth key={authMode} initialMode={authMode} onSession={enter} />;
  const staff = session.user.kind === "staff";
  // "My agency" opens the signed-in owner's or manager's own agency record.
  const leads = ["OWNER", "MANAGER"].includes(session.user.role) && Boolean(session.user.agencyId);
  const unlinked = !staff && !session.user.agencyId;
  const nav = staff ? officeNav : agencyNav.filter((item) => (!("lead" in item) || leads) && !(unlinked && agencyOnlyViews.includes(item.view)));
  const hrefFor = (target: View) => routeFor(target, target === "agency" && !staff ? session.user.agencyId || "" : "");
  const countryQuery = country ? `country=${encodeURIComponent(country)}` : "";
  const roleNames: Record<string, string> = { SUPER_ADMIN: "Super admin", ADMIN_SUPPORT: "Admin support", MAINTENANCE: "Maintenance", OWNER: "Agency owner" };
  const roleLabel = roleNames[session.user.role] || pretty(session.user.role);
  return <div className={`app${navOpen ? " nav-open" : ""}`}><div className="scrim" onClick={() => setNavOpen(false)} /><aside className="sidebar"><div className="logo"><span className="logo-mark"><Icons.MapPin size={20} /></span><b>Place<span>In</span></b><em>{staff ? "HQ" : "Agency"}</em></div><nav>{nav.map((item) => <div key={item.label}>{"section" in item && item.section && <div className="section">{item.section}</div>}<Link href={hrefFor(item.view)} className={pathname === hrefFor(item.view) || (item.view !== "dashboard" && item.view !== "agency" && pathname.startsWith(`${hrefFor(item.view)}/`)) ? "active" : ""} onClick={(event) => { if (!confirmLeave()) { event.preventDefault(); return; } setNotice(""); setUndo(null); }}><Icon name={item.icon} /><span>{item.label}</span>{item.view === "health" && <i />}</Link></div>)}</nav>
    <div className="side-foot"><div className="side-user"><Avatar name={session.user.name} /><p><b>{session.user.name}</b><small>{roleLabel}</small></p><button title="Sign out" aria-label="Sign out" onClick={() => leave("sign")}><Icons.LogOut size={16} /></button></div><select value="" onChange={(event) => { if (event.target.value) openScreen(event.target.value); }}><option value="">Open a design screen</option><optgroup label="Agency portal">{screens.filter((item) => !item.office).map((item) => <option key={item.id} value={item.id}>{item.id}</option>)}</optgroup><optgroup label="Head office">{screens.filter((item) => item.office).map((item) => <option key={item.id} value={item.id}>{item.id}</option>)}</optgroup></select></div></aside>
    <div className="workspace"><header className="topbar"><button className="icon-btn menu-btn" aria-label="Open navigation" onClick={() => setNavOpen(true)}><Icons.Menu /></button><div className="switcher"><Icons.Building2 size={16} /><b>{staff ? "Head Office" : session.user.agencyName || "Agency"}</b></div>
      {staff ? <CountrySelect value={country} setValue={setCountry} /> : <div className="country"><Icons.Globe2 size={15} /> Malaysia</div>}
      <div className="head-search search-wrap"><Icons.Search size={16} /><input ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={staff ? "Search agencies, agents, properties…" : "Search properties, projects, people…"} /><kbd>⌘ K</kbd>{hits && <div className="search-pop">{([
        ["Agencies", hits.agencies, "agency"],
        ["Agents", hits.agents, "agent"],
        ["Properties", hits.properties, "property"],
        ["Users", hits.users, "user"],
      ] as [string, any[] | undefined, View][]).map(([label, rows, target]) => (rows || []).length ? <div key={label} className="search-group"><small>{label}</small>{(rows || []).map((hit: any) => <button key={hit.id} onClick={() => { go(target, hit.id); setQuery(""); setHits(null); }}><b>{hit.name || hit.title}</b><small>{hit.email || hit.reference || hit.code || hit.city || ""}</small></button>)}</div> : null)}{!hits.agencies?.length && !hits.agents?.length && !hits.properties?.length && !hits.users?.length && <div className="empty">No matches.</div>}</div>}</div>
      <button className="icon-btn" title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} aria-label="Toggle theme" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? <Icons.Sun /> : <Icons.Moon />}</button>
      <button className="icon-btn" title="Notifications" aria-label="Notifications" onClick={() => go(staff ? "notifications" : "appointments")}><Icons.Bell /><i /></button>
      <div className="profile-wrap"><button className="profile" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}><Avatar name={session.user.name} /><b>{session.user.name}<small>{roleLabel}</small></b><Icons.ChevronDown size={16} /></button>
        {menuOpen && <div className="menu-pop"><header><b>{session.user.name}</b><small>{session.user.email || roleLabel}</small></header>{!unlinked && <button onClick={() => go("settings")}><Icons.Settings size={16} /> Settings</button>}<button onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? <Icons.Sun size={16} /> : <Icons.Moon size={16} />} {theme === "dark" ? "Light mode" : "Dark mode"}</button><button className="danger-item" onClick={() => leave("sign")}><Icons.LogOut size={16} /> Sign out</button></div>}
      </div>
    </header><main>{notice && <div className="banner"><span>{notice}</span>{undo && <button type="button" className="btn outline sm" onClick={() => { const run = undo; setUndo(null); setNotice(""); run().then(() => setNotice("Change undone.")).catch((error: Error) => setNotice(error.message || "Could not undo")); }}>Undo</button>}</div>}<ConsoleContext.Provider value={{ session, view, go, id: "", countryQuery, wizardStep, setWizardStep, notify, setDirty }}>{children}</ConsoleContext.Provider></main></div></div>;
}

function CountrySelect({ value, setValue }: { value: string; setValue: (value: string) => void }) {
  const state = useQuery("/api/platform/countries");
  const rows = state.data || [];
  return <div className="country"><Icons.Globe2 size={16} /><select value={value} onChange={(event) => setValue(event.target.value)}><option value="">All countries</option>{rows.map((row: any) => <option key={row.code} value={row.code}>{row.name}</option>)}</select></div>;
}

function Screen(props: { session: Session; view: View; go: Go; id: string; countryQuery: string; wizardStep: number; setWizardStep: (n: number) => void; notify: Notify; setDirty?: (value: boolean) => void }) {
  const { view, session } = props;
  const staff = session.user.kind === "staff";
  if (!staff && ["agencies", "users", "user", "analytics", "countries", "subscriptions", "staff", "notifications", "health", "audit"].includes(view)) return <Denied text="This screen is part of the head-office portal." />;
  if (staff && view === "insights") return <Denied text="Performance analytics belongs to an agency. Choose A21 in the screen list to open it as Amina Properties." />;
  if (!staff && !session.user.agencyId && agencyOnlyViews.includes(view)) return <NeedsAgency {...props} />;
  if (view === "dashboard") return staff ? <OfficeHome {...props} /> : ["OWNER", "MANAGER"].includes(session.user.role) && session.user.agencyId ? <CompanyHome {...props} /> : <AgencyHome {...props} />;
  if (view === "properties") return <Properties {...props} />;
  if (view === "wizard") return <Wizard {...props} />;
  if (view === "property") return <PropertyDetail {...props} />;
  if (view === "reels") return <Reels {...props} />;
  if (view === "upload") return <UploadReel {...props} />;
  if (view === "projects") return <Projects {...props} />;
  if (view === "project") return <ProjectDetail {...props} />;
  if (view === "team" || view === "agents") return <People {...props} team={view === "team"} />;
  if (view === "agent") return <AgentDetail {...props} />;
  if (view === "enquiries") return <Enquiries {...props} />;
  if (view === "appointments") return <Appointments {...props} />;
  if (view === "offers") return <Offers {...props} />;
  if (view === "outcomes") return <Outcomes {...props} />;
  if (view === "approvals") return <Moderation {...props} />;
  if (view === "agencies") return <Agencies {...props} />;
  if (view === "agency") return <AgencyDetail {...props} />;
  if (view === "users") return <Users {...props} />;
  if (view === "user") return <UserDetail {...props} />;
  if (view === "analytics" || view === "insights" || view === "audience") return <Analytics {...props} />;
  if (view === "countries") return <Countries {...props} />;
  if (view === "subscriptions") return <Subscriptions {...props} />;
  if (view === "invoices") return <Invoices {...props} />;
  if (view === "tickets") return <Tickets {...props} />;
  if (view === "staff") return <Staff {...props} />;
  if (view === "settings") return staff ? <PlatformSettings {...props} /> : <AgencySettings {...props} />;
  if (view === "notifications") return <Notifications {...props} />;
  if (view === "health") return <Health {...props} />;
  return <Audit {...props} />;
}
function EmptyState({ icon, title, text, action }: { icon: keyof typeof Icons; title: string; text: string; action?: React.ReactNode }) {
  const Glyph = Icons[icon] as React.ComponentType<{ size?: number }>;
  return <section className="card panel empty"><span className="empty-ico"><Glyph size={24} /></span><b>{title}</b><small>{text}</small>{action && <div style={{ marginTop: 12 }}>{action}</div>}</section>;
}

function Denied({ text }: { text: string }) { return <section className="card panel denied"><h1>Permission denied</h1><p>{text}</p></section>; }

function NeedsAgency({ view, session, notify }: { view: View; session: Session; notify: Notify }) {
  const [joinOpen, setJoinOpen] = useState(false);
  const title = view === "team" ? "Team" : view === "approvals" ? "Approval queue" : "Agency settings";
  return <><Head title={title} /><section className="card panel empty"><span className="empty-ico"><Icons.Building2 size={24} /></span><b>{title} is available once you join an agency</b><small>Your account is not linked to an agency yet. Head office can add you, or you can send them a request.</small><button type="button" className="btn gold" style={{ marginTop: 12 }} onClick={() => setJoinOpen(true)}>Send an agency request</button></section>
    {joinOpen && <JoinAgencyDialog session={session} onClose={() => setJoinOpen(false)} onSent={(message) => { setJoinOpen(false); notify(message); }} />}</>;
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}
function Hero({ name, sub, kpis, children }: { name: string; sub: string; code?: string; kpis: [React.ReactNode, string][]; children?: React.ReactNode }) {
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  return <section className="hero"><div><span className="hero-eyebrow"><i />{today}</span><h1>{greeting()}, <span>{name.split(" ")[0]}</span></h1><p>{sub}</p>{children && <div className="hero-actions">{children}</div>}</div>
    <div className="hero-kpis">{kpis.map(([value, label]) => <div key={label}><b>{value}</b><span>{label}</span></div>)}</div></section>;
}

function OfficeHome({ go, countryQuery, session }: { go: Go; countryQuery: string; session: Session }) {
  usePageTitle("Dashboard · PlaceIn");
  const router = useRouter();
  const state = useQuery(`/api/dashboard/office${countryQuery ? `?${countryQuery}` : ""}`);
  const open = (path: string) => router.push(path);
  return <Gate state={state}>{(data) => <>
    <Hero name={session.user.name} code="01 / 24" sub={`Platform overview · ${data.scope}. Paying agencies and free property seekers are counted separately. Updated ${when(data.updatedAt)}.`} kpis={data.attention.map((item: any) => [item.count, item.label])}><button className="btn gold" onClick={() => go("agencies")}><Icons.Building2 size={16} /> View agencies</button><button className="btn glass" onClick={() => downloadCsv("agencies").catch((error) => alert(error.message))}><Icons.Download size={16} /> Export agencies</button></Hero>
    <Metrics><Stat icon="Building2" title="Active agencies" value={data.agencies.active} note={`${data.agencies.joinedThisMonth} joined this month`} onClick={() => open("/agencies?status=ACTIVE")} /><Stat icon="Users" title="Agent accounts" value={data.agents} note="Active memberships" tone="purple" onClick={() => open("/agents")} /><Stat icon="House" title="Available listings" value={data.liveProperties} note="Live and available" tone="green" onClick={() => open("/properties?publication=LIVE&status=AVAILABLE")} /><Stat icon="KeyRound" title="Reported sold or let" value={data.reportedSoldOrLet} note="This month, agency reported" tone="orange" onClick={() => open("/outcomes")} /></Metrics>
    <Metrics><Stat icon="Download" title="Downloads" value={data.downloads.toLocaleString()} note="Store reports, not accounts" tone="blue" onClick={() => open("/analytics")} /><Stat icon="UserRound" title="Registered users" value={data.freeUsers.registered.toLocaleString()} note={`${data.freeUsers.newThisMonth} new this month`} tone="purple" onClick={() => open("/users")} /><Stat icon="MessageSquareText" title="Enquiries" value={data.enquiries} note={`${data.offers} offers · ${data.appointments} appointments`} tone="pink" onClick={() => open("/enquiries")} /><Stat icon="CircleDollarSign" title="Paid invoices" value={data.finance ? `£${data.finance.paidInvoicesGbp.toLocaleString()}` : "Hidden"} note={data.finance ? "GBP reporting currency" : "Finance access required"} tone="green" onClick={() => open(data.finance ? "/invoices?status=PAID" : "/invoices")} /></Metrics>
    {!data.finance && <div className="banner">Subscription revenue, overdue balances and failed payments are hidden for this role.</div>}
    {data.finance && <Metrics cols={3}><Stat icon="Coins" title="Outstanding" value={`£${data.finance.outstandingGbp.toLocaleString()}`} note="Converted to GBP" onClick={() => open("/invoices")} /><Stat icon="TriangleAlert" title="Overdue" value={`£${data.finance.overdueGbp.toLocaleString()}`} note="Still unpaid after the due date" tone="red" onClick={() => open("/invoices?status=OVERDUE")} /><Stat icon="CircleX" title="Failed attempts" value={data.finance.failedAttempts} note="From payment-provider records" tone="orange" onClick={() => open("/invoices")} /></Metrics>}
    <div className="grid two">
      <Series series={data.series} label="Property views" />
      <section className="card panel"><h2>Needs attention</h2>{data.attention.map((item: any) => <button className="list-row" key={item.label} onClick={() => go(item.label.includes("Agency") ? "agencies" : "approvals")}><b>{item.label}</b><Badge status={item.count ? "HIGH" : "ACTIVE"}>{item.count}</Badge><span>Open</span></button>)}</section>
    </div>
    <Table columns={["Agency", "Country", "Agents", "Status", ""]} rows={data.latestAgencies.map((row: any) => [<Who key={row.id} name={row.name} sub="Latest agency" />, row.country, row.agents, <Badge key="s" status={row.status}>{pretty(row.status)}</Badge>, <button key="v" className="btn outline sm" onClick={(event) => { event.stopPropagation(); go("agency", row.id); }}>View</button>])} onRow={(index) => go("agency", data.latestAgencies[index].id)} />
  </>}</Gate>;
}
function CompanyHome({ go, session }: { go: Go; session: Session }) {
  usePageTitle("Company dashboard · PlaceIn");
  const state = useQuery("/api/dashboard/company");
  return <Gate state={state}>{(data) => {
    const t = data.totals;
    const seatPct = data.seats.total ? Math.min(100, (data.seats.used / data.seats.total) * 100) : 0;
    const listingPct = data.listingsAllowance.total ? Math.min(100, (data.listingsAllowance.used / data.listingsAllowance.total) * 100) : 0;
    const quiet = data.team.filter((row: any) => row.status === "ACTIVE" && row.liveListings === 0).length;
    const overdue = (data.invoicesDue || []).filter((row: any) => row.status === "OVERDUE").length;
    const attention = [
      { label: "Enquiries with no agent", count: t.unassignedEnquiries, go: "enquiries" as View },
      { label: "Listings waiting for your approval", count: t.pendingApprovals, go: "approvals" as View },
      { label: "Overdue invoices", count: overdue, go: "agency" as View },
      { label: "Active agents with no live listing", count: quiet, go: "team" as View },
    ];
    return <>
      <Hero name={data.agency.name} sub={`Company overview · ${[data.agency.city, data.agency.country].filter(Boolean).join(", ") || "Your agency"} · ${data.agency.code}. Every agent, listing and lead in your agency.`} kpis={[[`${data.seats.used}/${data.seats.total}`, "Agent seats used"], [t.liveListings, "Live listings"]]}>
        <button className="btn gold" onClick={() => go("team")}><Icons.UserPlus size={16} /> Add agent</button>
        <button className="btn outline" onClick={() => go("wizard")}><Icons.Plus size={16} /> Add property</button>
      </Hero>
      {data.agency.status !== "ACTIVE" && <div className="banner">This agency is {pretty(data.agency.status).toLowerCase()}. Some actions are paused until head office reactivates it.</div>}
      <Metrics cols={6}>
        <Stat icon="House" title="Live listings" value={t.liveListings} note={`${data.listingsAllowance.total} allowed on plan`} tone="green" onClick={() => go("properties")} />
        <Stat icon="MessageSquareText" title="Open enquiries" value={t.openEnquiries} note={`${t.unassignedEnquiries} unassigned`} tone="pink" onClick={() => go("enquiries")} />
        <Stat icon="CalendarCheck" title="Upcoming viewings" value={t.upcomingViewings} note="Booked across the team" tone="purple" onClick={() => go("appointments")} />
        <Stat icon="CircleDollarSign" title="Open offers" value={t.openOffers} note="Waiting for a decision" tone="orange" onClick={() => go("offers")} />
        <Stat icon="BadgeCheck" title="Deals this month" value={t.dealsThisMonth} note="Sold or let" tone="green" onClick={() => go("outcomes")} />
        <Stat icon="Inbox" title="Enquiries this month" value={t.enquiriesThisMonth} note="All agents" onClick={() => go("enquiries")} />
      </Metrics>
      <section className="card panel"><div className="panel-head"><h2>Team performance</h2><button className="btn ghost sm" onClick={() => go("team")}>Manage team</button></div>
        <Table empty="No agents yet. Add your first agent" columns={["Agent", "Role", "Status", "Live listings", "Open enquiries", "Enquiries (30 days)", "Upcoming viewings", "Reel views", ""]} rows={data.team.map((row: any) => [<Who key={row.id} name={row.name} sub={row.email} />, pretty(row.role), <Badge key="s" status={row.status}>{pretty(row.status)}</Badge>, row.liveListings, row.openEnquiries, row.enquiries30d, row.upcomingViewings, row.reelViews, <button key="v" className="btn outline sm" onClick={(event) => { event.stopPropagation(); go("agent", row.id); }}>View</button>])} onRow={(index) => go("agent", data.team[index].id)} />
      </section>
      <div className="grid three">
        <section className="card panel stack"><h2>Plan usage</h2>
          <div className="meter"><span style={{ width: 110 }}>Agent seats</span><i style={{ width: `${seatPct}%` }} /><b>{data.seats.used}/{data.seats.total}</b></div>
          <div className="meter"><span style={{ width: 110 }}>Live listings</span><i style={{ width: `${listingPct}%` }} /><b>{data.listingsAllowance.used}/{data.listingsAllowance.total}</b></div>
          {data.subscription ? <div className="kv"><span>Plan</span><b>{pretty(data.subscription.plan)}</b><span>Status</span><b>{pretty(data.subscription.status)}</b>{data.subscription.trialEndsAt && data.subscription.status === "TRIAL" && <><span>Trial ends</span><b>{day(data.subscription.trialEndsAt)}</b></>}<span>Renews</span><b>{day(data.subscription.renewsAt)}</b>{data.subscription.monthlyFee != null && <><span>Monthly fee</span><b>{money(data.subscription.monthlyFee, data.subscription.currency)}</b></>}</div> : <p className="muted">No subscription on file.</p>}
        </section>
        <section className="card panel"><h2>Needs attention</h2>{attention.map((item) => <button key={item.label} className="list-row" onClick={() => item.go === "agency" ? go("agency", data.agency.id) : go(item.go)}><b>{item.label}</b><Badge status={item.count ? "HIGH" : "ACTIVE"}>{item.count}</Badge></button>)}
          {data.invoicesDue && data.invoicesDue.length > 0 && <><h3 style={{ marginTop: 14 }}>Invoices due</h3>{data.invoicesDue.map((row: any) => <div className="list-row" key={row.id}><span className="stack-name"><b>{row.number}</b><small>Due {day(row.dueDate)}</small></span><Badge status={row.status}>{money(row.outstanding, row.currency)}</Badge></div>)}</>}
        </section>
        <section className="card panel"><div className="panel-head"><h2>Recent activity</h2><button className="btn ghost sm" onClick={() => go("agency", data.agency.id)}>All activity</button></div>{data.activity.map((item: any) => <div className="timeline-item" key={item.id}><b>{pretty(item.action.replace(/\./g, "_"))}</b><small>{item.actorName} · {when(item.createdAt)}</small>{item.detail && <small className="muted">{item.detail}</small>}</div>)}{!data.activity.length && <div className="empty">No activity yet.</div>}</section>
      </div>
    </>;
  }}</Gate>;
}

function AgencyHome({ go, session, notify }: { go: Go; session: Session; notify: Notify }) {
  usePageTitle("Dashboard · PlaceIn");
  const state = useQuery("/api/dashboard/agency");
  const [joinOpen, setJoinOpen] = useState(false);
  return <Gate state={state}>{(data) => <>
    {!session.user.agencyId && <Note>Your account is not linked to an agency yet, so you see only your own listings and leads. Ask PlaceIn head office to add you to your agency, or <button type="button" className="link-btn" onClick={() => setJoinOpen(true)}>send an agency request</button>.</Note>}
    {joinOpen && <JoinAgencyDialog session={session} onClose={() => setJoinOpen(false)} onSent={(message) => { setJoinOpen(false); notify(message); }} />}
    <Hero name={session.user.name} code="01 / 22" sub={`Today’s listings, enquiries, appointments and reel plays for ${session.user.agencyName || "your agency"}.`} kpis={[[data.enquiriesThisMonth, "Enquiries this month"], [data.appointments.length, "Viewings today"]]}><button className="btn gold" onClick={() => go("wizard")}><Icons.Plus size={16} /> Add property</button><button className="btn glass" onClick={() => go("upload")}><Icons.Video size={16} /> Upload reel</button></Hero>
    <Metrics><Stat icon="House" title="Available properties" value={data.available} note="Live listings" tone="green" /><Stat icon="MessageSquareText" title="Open enquiries" value={data.openEnquiries} note={`${data.enquiriesThisMonth} this month`} tone="pink" /><Stat icon="CalendarCheck" title="Upcoming appointments" value={data.upcomingAppointments} note={`${data.appointments.length} today`} tone="purple" /><Stat icon="Users" title="Followers" value={Number(data.followers || 0).toLocaleString()} note={`${Number(data.newFollowers || 0).toLocaleString()} new this month`} tone="blue" /></Metrics>
    <Metrics><Stat icon="Heart" title="Reel likes" value={Number(data.likes || 0).toLocaleString()} note="On the team’s reels" tone="pink" /><Stat icon="Bookmark" title="Saves" value={Number(data.saves || 0).toLocaleString()} note={`${Number(data.propertySaves || 0).toLocaleString()} listings · ${Number(data.reelSaves || 0).toLocaleString()} reels`} /><Stat icon="Share2" title="Reel shares" value={Number(data.shares || 0).toLocaleString()} note="Shared from the app" /><Stat icon="CalendarCheck" title="Completed viewings" value={Number(data.confirmedViewings || 0).toLocaleString()} note="Not a sale" tone="green" /></Metrics>
    <div className="grid two"><section className="card panel"><div className="panel-head"><h2>Today’s appointments</h2><button className="btn ghost sm" onClick={() => go("appointments")}>View calendar</button></div>{data.appointments.map((row: any) => <div className="list-row" key={row.id}><b>{new Date(row.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</b><Who name={row.customer} sub={row.property} /><Badge status={row.status}>{pretty(row.status)}</Badge></div>)}{!data.appointments.length && <div className="empty">No appointments today.</div>}</section>
      <section className="card panel"><h2>Needs attention</h2>{(data.attention || []).map((item: any) => <div className="list-row" key={item.label}><b>{item.label}</b><Badge status={item.count ? "HIGH" : "ACTIVE"}>{item.count}</Badge></div>)}{!(data.attention || []).length && <div className="empty">Nothing is waiting.</div>}</section></div>
    <div className="grid two"><section className="card panel"><h2>Recent enquiries</h2><Table columns={["Customer", "Property", "Status"]} rows={data.recentEnquiries.map((row: any) => [<Who key={row.id} name={row.customer} sub={row.summary} />, row.property || "—", <Badge key="s" status={row.status}>{pretty(row.status)}</Badge>])} onRow={() => go("enquiries")} /></section>
      <section className="card panel"><h2>Latest listings</h2>{(data.properties || []).slice(0, 4).map((row: any) => <button key={row.id} className="list-row" onClick={() => go("property", row.id)}><Thumb url={row.coverUrl} /><span className="stack-name"><b>{row.title}</b><small>{money(row.price, row.currency)}</small></span><Badge status={row.publication === "LIVE" ? "LIVE" : row.status}>{pretty(row.publication === "LIVE" ? "LIVE" : row.status)}</Badge></button>)}</section></div>
  </>}</Gate>;
}
function Stat(props: { icon: string; title: string; value: React.ReactNode; note?: string; tone?: string; onClick?: () => void }) {
  return <Metric {...props} />;
}
function Series({ series, label, field }: { series: any[]; label: string; field?: string }) {
  return <section className="card panel"><h2>{label}</h2><Bars series={series || []} field={field} /></section>;
}
function Breakdown({ title, rows }: { title: string; rows: any[] }) {
  const list = rows || [];
  return <section className="card panel"><h2>{title}</h2><Table columns={["Name", "Views", "Unique viewers", "Watch time", "Finished", "Likes", "Saves", "Shares", "Enquiries", "Viewings"]} rows={list.map((row) => [row.name, row.views || 0, row.uniqueViewers || 0, clock(row.watchTimeSec), row.completions || 0, row.likes || 0, row.saves || 0, row.shares || 0, row.enquiries || 0, row.viewings || 0])} /></section>;
}

function Properties({ go, countryQuery, session, notify }: { go: Go; countryQuery: string; session: Session; notify: (s: string) => void }) {
  const staff = session.user.kind === "staff";
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [publication, setPublication] = useState("");
  const [listingType, setListingType] = useState("");
  const [propertyType, setPropertyType] = useState("");
  const [projectId, setProjectId] = useState("");
  const [agentId, setAgentId] = useState("");
  const [picked, setPicked] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [counts, setCounts] = useState<any>(null);
  const [urlReady, setUrlReady] = useState(false);
  const projects = useAllRows("/api/projects");
  const agents = useAllRows("/api/agents");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setQ(params.get("q") || "");
    setStatus(params.get("status") || "");
    setPublication(params.get("publication") || "");
    setListingType(params.get("listingType") || "");
    setPropertyType(params.get("propertyType") || "");
    setProjectId(params.get("projectId") || "");
    setAgentId(params.get("agentId") || "");
    setPage(Number(params.get("page") || 1));
    setUrlReady(true);
  }, []);
  useEffect(() => {
    if (!urlReady) return;
    const params = new URLSearchParams();
    const entries: Record<string, string> = { q, status, publication, listingType, propertyType, projectId, agentId, page: page > 1 ? String(page) : "" };
    for (const [key, value] of Object.entries(entries)) if (value) params.set(key, value);
    const query = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${query ? `?${query}` : ""}`);
  }, [urlReady, q, status, publication, listingType, propertyType, projectId, agentId, page]);
  const path = urlReady ? `/api/properties?page=${page}&pageSize=${pageSize}&q=${encodeURIComponent(q)}&status=${status}&publication=${publication}&listingType=${listingType}&propertyType=${encodeURIComponent(propertyType)}&projectId=${projectId}&agentId=${agentId}${countryQuery ? `&${countryQuery}` : ""}` : null;
  const state = useQuery(path);
  const listingState = urlReady ? state : { loading: true, error: "", data: null, reload: state.reload };
  useEffect(() => { if (state.data?.counts) setCounts(state.data.counts); }, [state.data]);
  useEffect(() => { setSelected([]); }, [path]);
  const filtered = Boolean(q || listingType || propertyType || projectId || agentId || (staff && (status || publication)));
  function reset<T>(setter: (value: T) => void) { return (value: T) => { setter(value); setPage(1); }; }
  function clearFilters() { setQ(""); setListingType(""); setPropertyType(""); setProjectId(""); setAgentId(""); if (staff) { setStatus(""); setPublication(""); } setPage(1); }
  const tabs: [string, string][] = [["", "All"], ["LIVE", "Live"], ["DRAFT", "Draft"], ["PENDING_REVIEW", "Pending approval"], ["CHANGES_REQUESTED", "Needs changes"], ["SOLD", "Sold"], ["LET", "Let"]];
  const outcomeTab = (id: string) => id === "SOLD" || id === "LET";
  const tabCount = (id: string) => counts ? (id === "" ? counts.all : outcomeTab(id) ? counts.status?.[id] : counts.publication?.[id]) || 0 : null;
  const rowsOf = () => (state.data?.data || []) as any[];
  const chosenRows = () => selected.map((index) => rowsOf()[index]).filter(Boolean);
  function exportSelected() {
    const cell = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const lines = [["Reference", "Title", "Agency", "Agent", "Project", "Price", "Currency", "Status", "Publication"].join(","), ...chosenRows().map((row) => [row.reference, row.title, row.agency?.name, row.agent?.name, row.project?.name, row.price, row.currency, row.status, row.publication].map(cell).join(","))];
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    link.download = `properties-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }
  async function bulkPublication(next: "LIVE" | "UNPUBLISHED") {
    const rows = chosenRows().filter((row) => row.publication !== next);
    if (!rows.length) { notify(`Every selected listing is already ${next === "LIVE" ? "live" : "unpublished"}.`); return; }
    setBusy(true);
    const results = await Promise.allSettled(rows.map((row) => api(`/api/properties/${row.id}/publication`, { method: "POST", body: { publication: next, reason: "Bulk update from the properties directory." } })));
    setBusy(false);
    const failed = results.filter((result) => result.status === "rejected") as PromiseRejectedResult[];
    notify(failed.length ? `${rows.length - failed.length} updated, ${failed.length} not changed: ${failed[0].reason?.message || "request failed"}` : `${rows.length} listing${rows.length === 1 ? "" : "s"} ${next === "LIVE" ? "published" : "unpublished"}.`);
    setSelected([]);
    state.reload();
  }
  const statusBadge = (row: any) => <Badge key="s" status={row.publication === "LIVE" ? "LIVE" : row.publication === "DRAFT" ? "DRAFT" : row.status}>{pretty(row.publication === "LIVE" ? "Live" : row.publication === "CHANGES_REQUESTED" ? "Needs changes" : row.publication === "PENDING_REVIEW" ? "Pending approval" : row.status)}</Badge>;
  const bulkBar = selected.length > 0 && <div className="bulk-bar"><b>{selected.length} selected</b><button className="btn ghost sm" onClick={() => setSelected([])}>Clear</button><span /><button className="btn outline sm" onClick={exportSelected}><Icons.Download size={14} /> Export CSV</button><button className="btn outline sm" disabled={busy} onClick={() => bulkPublication("UNPUBLISHED")}>Unpublish</button><button className="btn gold sm" disabled={busy} onClick={() => bulkPublication("LIVE")}>{busy ? "Updating…" : "Publish"}</button></div>;
  return <><Head code={screenLabel(staff, "02", "06")} title={staff ? "Properties directory" : "Properties"} sub={staff ? "All agency listings across PlaceIn. Publication and outcome are tracked separately." : "Manage all your property listings. Add, edit and track the status of your properties."}>
    {staff && <button className="btn outline" onClick={() => go("approvals")}><Icons.Flag size={16} /> Review flagged</button>}
    {staff && <button className="btn outline" onClick={() => downloadCsv("properties").catch((error) => alert(error.message))}><Icons.Download size={16} /> Export</button>}
    <button className="btn gold" onClick={() => go("wizard")}><Icons.Plus size={16} /> Add property</button>
  </Head>
    {!staff && <div className="seg">{tabs.map(([id, label]) => <button key={label} className={(outcomeTab(id) ? status === id : publication === id && !outcomeTab(status)) ? "on" : ""} onClick={() => { if (outcomeTab(id)) { setStatus(id); setPublication(""); } else { setPublication(id); setStatus(""); } setPage(1); }}>{label}{tabCount(id) !== null && <em>{tabCount(id)}</em>}</button>)}</div>}
    <div className="filters toolbar">
      <input value={q} placeholder="Search by reference, title or location" onChange={(event) => reset(setQ)(event.target.value)} />
      <Select value={propertyType} set={reset(setPropertyType)} options={["", "Residence", "Apartment", "Villa", "Investment"]} labels={["All categories", "Residence", "Apartment", "Villa", "Investment"]} />
      <select value={projectId} onChange={(event) => reset(setProjectId)(event.target.value)}><option value="">All projects</option>{(projects.data?.data || []).map((row: any) => <option key={row.id} value={row.id}>{row.name}</option>)}</select>
      <select value={agentId} onChange={(event) => reset(setAgentId)(event.target.value)}><option value="">All agents</option>{(agents.data?.data || []).map((row: any) => <option key={row.id} value={row.id}>{row.name}{staff && row.agency?.name ? ` · ${row.agency.name}` : ""}</option>)}</select>
      <Select value={listingType} set={reset(setListingType)} options={["", "SALE", "RENT"]} labels={["Sale or rent", "Sale", "Rent"]} />
      {staff && <Select value={publication} set={reset(setPublication)} options={["", "DRAFT", "PENDING_REVIEW", "CHANGES_REQUESTED", "LIVE", "UNPUBLISHED", "REJECTED"]} labels={["Publication", "Draft", "Pending review", "Needs changes", "Published", "Unpublished", "Rejected"]} />}
      {staff && <Select value={status} set={reset(setStatus)} options={["", "AVAILABLE", "UNDER_OFFER", "SOLD", "LET", "WITHDRAWN", "EXPIRED"]} labels={["Property status", "Available", "Under offer", "Sold", "Let", "Withdrawn", "Expired"]} />}
      {filtered && <button className="btn ghost sm" onClick={clearFilters}><Icons.CircleX size={14} /> Clear filters</button>}
    </div>
    <Gate state={listingState}>{(data) => {
      const current = data.data[picked] || data.data[0];
      return staff ? <div className="split"><div>{bulkBar}<Table active={picked} selected={selected} onSelect={setSelected} columns={["Property", "Agency / agent", "Country", "Status", "Publication", "Quality"]} rows={data.data.map((row: any) => [
        <div className="who" key={row.id}><Thumb url={row.coverUrl} /><p><b>{row.title}</b><small>{row.reference} · {row.listingType === "RENT" ? "Rent" : "Sale"} · {money(row.price, row.currency)}</small></p></div>,
        <span key="a" className="stack-name"><b>{row.agency?.name}</b><small>{row.agent?.name || "Unassigned"}</small></span>,
        row.countryName, <Badge key="s" status={row.status}>{pretty(row.status)}</Badge>, <Badge key="p" status={row.publication}>{pretty(row.publication)}</Badge>, <Badge key="q" status={row.mediaQuality === "PASS" || row.mediaQuality === "READY" ? "PASS" : "FAILED"}>{pretty(row.mediaQuality)}</Badge>,
      ])} onRow={setPicked} /><Pager data={data} page={page} setPage={setPage} pageSize={pageSize} setPageSize={setPageSize} /></div>
        {current && <aside className="card rail"><div className="project-img" style={{ backgroundImage: `url(${current.coverUrl})`, borderRadius: 12 }}><Badge status={current.status}>{pretty(current.status)}</Badge><Badge status={current.publication}>{pretty(current.publication)}</Badge></div><h2>{current.title}</h2><p className="muted">{current.reference}</p><div className="kv"><span>Agency</span><b>{current.agency?.name}</b><span>Agent</span><b>{current.agent?.name || "Unassigned"}</b><span>Location</span><b>{current.area}, {current.city}</b><span>Views</span><b>{current.views}</b><span>Saves</span><b>{current.saves}</b></div><button className="btn gold" onClick={() => go("property", current.id)}>Open property</button></aside>}
      </div> : <>{bulkBar}<Table selected={selected} onSelect={setSelected} columns={["Property", "Project", "Agent", "Price", "Status", "Updated", ""]} rows={data.data.map((row: any) => [
        <div className="who" key={row.id}><Thumb url={row.coverUrl} /><p><b>{row.title}</b><small>{row.reference} · {row.beds} bd · {row.baths} ba · {Number(row.sizeSqft || 0).toLocaleString()} sq ft</small></p></div>,
        <span key="pj" className="num">{row.project?.name || "—"}</span>, <Who key="ag" name={row.agent?.name || "Unassigned"} />, <b key="pr" className="num">{money(row.price, row.currency)}</b>,
        statusBadge(row), <span key="up" className="num muted">{day(row.uploadedAt)}</span>,
        <span key="act" className="row-actions"><button className="btn outline sm" onClick={(event) => { event.stopPropagation(); go("property", row.id); }}>View</button><button className="btn outline sm icon-only" title="Edit property" aria-label={`Edit ${row.title}`} onClick={(event) => { event.stopPropagation(); go("wizard", row.id); }}><Icons.Pencil size={13} /></button></span>,
      ])} onRow={(index) => go("property", data.data[index].id)} /><Pager data={data} page={page} setPage={setPage} pageSize={pageSize} setPageSize={setPageSize} /></>;
    }}</Gate></>;
}


function PropertyDetail({ id, go, notify, session }: { id: string; go: Go; notify: (s: string) => void; session: Session }) {
  const state = useQuery(id ? `/api/properties/${id}` : null);
  const [reason, setReason] = useState("Owner confirmed the change.");
  const [status, setStatus] = useState("SOLD");
  const [lead, setLead] = useState("unknown");
  const [active, setActive] = useState(0);
  async function act(path: string, body: unknown) {
    try { await api(path, { method: "POST", body }); notify("Saved. The activity history has a new entry."); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not save"); }
  }
  if (!id) return <PickFirst path="/api/properties?pageSize=1" go={(value) => go("property", value)} label="property" />;
  const photos = (rowPhotos: any[]) => rowPhotos || [];
  return <Gate state={state}>{(row) => {
    const gallery = photos(row.photos);
    const cover = gallery[active]?.url || row.coverUrl || gallery[0]?.url;
    async function savePhotos(next: any[]) {
      await api(`/api/properties/${row.id}`, { method: "PATCH", body: { imageUrls: next.map((photo) => photo.url), imageMeta: next.map((photo) => ({ url: photo.url, width: photo.width, height: photo.height })) } });
      notify("Photos updated.");
      setActive(0);
      state.reload();
    }
    return <>
    <Head code={screenLabel(session.user.kind === "staff", "07", "07")} title="Property details and activity" sub="Manage property information, media, status and activity." crumb={<div className="crumb"><button onClick={() => go("properties")}>Properties</button> · {row.title}</div>}>
      <Badge status={row.status}>{pretty(row.status)}</Badge><Badge status={row.publication}>{pretty(row.publication)}</Badge>
      <button className="btn outline" onClick={() => go("wizard", row.id)}><Icons.Pencil size={14} /> Edit listing</button>
      <button className="btn outline" onClick={() => act(`/api/properties/${row.id}/publication`, { publication: row.publication === "LIVE" ? "UNPUBLISHED" : "LIVE", reason })}>{row.publication === "LIVE" ? "Unpublish" : "Publish"}</button>
      <button className="btn gold" onClick={() => act(`/api/properties/${row.id}/status`, { status, reason, leadAttributedToPlaceIn: lead === "unknown" ? undefined : lead === "yes" })}>Save outcome</button>
    </Head>
    <div className="grid two">
      {cover ? <div className="hero-gallery"><div className="main" style={{ backgroundImage: `url(${cover})` }} />{gallery.length > 1 && <div className="side">{gallery.map((photo: any, index: number) => <button key={photo.id} type="button" className={index === active ? "on" : ""} style={{ backgroundImage: `url(${photo.url})`, border: index === active ? "2px solid var(--gold)" : "0" }} onClick={() => setActive(index)} />)}{gallery.length < 2 && <i style={{ backgroundImage: `url(${cover})` }} />}</div>}</div> : <div className="hero-gallery empty-gallery"><span className="empty-ico"><Icons.ImageOff size={26} /></span><b>No photos yet</b><small>Add photos of at least 1600×1200 before this listing can be published.</small></div>}
      <section className="card panel"><div className="panel-head"><h2>{row.title}</h2><Badge status={row.listingType}>{row.listingType === "RENT" ? "For rent" : "For sale"}</Badge></div><p className="muted">{row.reference} · {row.area}, {row.city}, {row.countryName}</p><h1 style={{ margin: "8px 0" }}>{money(row.price, row.currency)}</h1><div className="kv"><span>Category</span><b>{row.propertyType || "—"}</b><span>Bedrooms</span><b>{row.beds}</b><span>Bathrooms</span><b>{row.baths}</b><span>Floor area</span><b>{Number(row.sizeSqft || 0).toLocaleString()} sq ft</b><span>Land area</span><b>{row.landAreaSqFt ? `${Number(row.landAreaSqFt).toLocaleString()} sq ft` : "—"}</b><span>Furnishing</span><b>{row.furnishing || "—"}</b><span>Availability</span><b>{row.availability || "—"}</b><span>Photos</span><b>{gallery.length}</b><span>Videos</span><b>{(row.videoUrls || []).length}</b><span>Layout plan</span><b>{row.layoutPlanUrl ? "Uploaded" : "—"}</b><span>Agency</span><b>{row.agency?.name}</b><span>Agent</span><b>{row.agent?.name || "Unassigned"}</b><span>Project</span><b>{row.project?.name || "—"}</b><span>Private address</span><b>{row.addressPrivate || "—"}</b></div></section>
    </div>
    <Metrics cols={4}><Stat icon="Eye" title="Property views" value={row.views} note="Recorded views" /><Stat icon="Users" title="Unique viewers" value={row.uniqueViewers} note="Deduplicated" tone="purple" /><Stat icon="Bookmark" title="Saves" value={row.saves} note="On this listing" tone="pink" /><Stat icon="MessageSquareText" title="Enquiries" value={row.enquiries?.length || 0} note={`${row.offers?.length || 0} offers`} tone="green" /></Metrics>
    <div className="grid three"><section className="card panel stack"><h2>Photos</h2>{gallery.map((photo: any, index: number) => <div key={photo.id} className="list-row"><button type="button" onClick={() => setActive(index)}><Thumb url={photo.url} /></button><span className="stack-name"><b>{photo.width && photo.height ? `${photo.width}×${photo.height}` : "Size not measured"}</b><small>{index === 0 ? "Cover" : `Photo ${index + 1}`}</small></span><Badge status={photo.quality === "PASS" || photo.quality === "READY" ? "PASS" : photo.quality === "FAILED" ? "FAILED" : "PENDING"}>{pretty(photo.quality || "PENDING")}</Badge></div>)}{!gallery.length && <div className="empty">No photos yet.</div>}<div className="inline-actions">{gallery[active] && active !== 0 && <button className="btn outline sm" onClick={() => { const next = [...gallery]; const [chosen] = next.splice(active, 1); savePhotos([chosen, ...next]).catch((error) => notify(error.message)); }}>Make cover</button>}{gallery[active] && <button className="btn outline sm" onClick={() => savePhotos(gallery.filter((_: any, index: number) => index !== active)).catch((error) => notify(error.message))}>Remove</button>}<label className="btn outline sm">Add photo<input type="file" accept="image/*" hidden onChange={async (event) => { const file = event.target.files?.[0]; event.target.value = ""; if (!file) return; try { const uploaded = await uploadFile(file); const size = await new Promise<{ width: number; height: number }>((resolve) => { const image = new Image(); image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight }); image.onerror = () => resolve({ width: 0, height: 0 }); image.src = uploaded.url; }); await api(`/api/properties/${row.id}/photos`, { method: "POST", body: { photos: [{ url: uploaded.url, ...size }] } }); notify("Photo added."); state.reload(); } catch (error) { notify(error instanceof Error ? error.message : "Could not add the photo"); } }} /></label></div>{(row.videoUrls || []).map((url: string) => <video key={url} src={url} controls playsInline style={{ width: "100%", borderRadius: 12 }} />)}<p className="muted">{row.note}</p></section>
      <section className="card panel"><h2>Recent enquiries and offers</h2>{(row.enquiries || []).slice(0, 4).map((item: any) => <div key={item.id} className="list-row"><Who name={item.freeUser?.name} sub={item.summary} /><Badge status={item.status}>{pretty(item.status)}</Badge></div>)}{(row.offers || []).slice(0, 3).map((item: any) => <div key={item.id} className="list-row"><Who name={item.freeUser?.name || "Offer"} sub={money(item.amount, item.currency)} /><Badge status={item.status}>{pretty(item.status)}</Badge></div>)}</section>
      <section className="card panel"><h2>Report an outcome</h2><p className="muted">Sold, let and withdrawn are agency reports. An accepted offer does not sell the property.</p><div className="stack"><Select value={status} set={setStatus} options={["AVAILABLE", "UNDER_OFFER", "SOLD", "LET", "WITHDRAWN", "EXPIRED"]} /><select value={lead} onChange={(event) => setLead(event.target.value)}><option value="unknown">Lead source unknown</option><option value="yes">Lead came through PlaceIn</option><option value="no">Lead did not come through PlaceIn</option></select><textarea value={reason} onChange={(event) => setReason(event.target.value)} /><button className="btn gold" onClick={() => act(`/api/properties/${row.id}/status`, { status, reason, leadAttributedToPlaceIn: lead === "unknown" ? undefined : lead === "yes" })}>Save outcome</button></div></section></div>
    <Table columns={["When", "Actor", "Change", "Reason"]} rows={(row.events || []).map((event: any) => [when(event.createdAt), event.actorName, pretty(event.change || event.fromStatus), event.reason || "—"])} />
  </>;
  }}</Gate>;
}
function PickFirst({ path, go, label }: { path: string; go: (id: string) => void; label: string }) {
  const state = useQuery(path);
  useEffect(() => { const id = state.data?.data?.[0]?.id || state.data?.id; if (id) go(id); }, [state.data, go]);
  return <Gate state={state}>{() => <section className="card panel">Opening the first {label}…</section>}</Gate>;
}

function loadLeaflet(): Promise<any> {
  const win = window as any;
  if (win.L) return Promise.resolve(win.L);
  if (!document.getElementById("leaflet-css")) {
    const link = document.createElement("link");
    link.id = "leaflet-css";
    link.rel = "stylesheet";
    link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(link);
  }
  return new Promise((resolve, reject) => {
    const ready = () => resolve(win.L);
    const existing = document.getElementById("leaflet-js");
    if (existing) {
      existing.addEventListener("load", ready, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.id = "leaflet-js";
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.onload = ready;
    script.onerror = () => reject(new Error("Map could not load"));
    document.body.appendChild(script);
  });
}

function PinMap({ latitude, longitude, onPin }: { latitude: string; longitude: string; onPin: (lat: number, lng: number) => void }) {
  const node = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const onPinRef = useRef(onPin);
  const coordsRef = useRef({ latitude, longitude });
  onPinRef.current = onPin;
  coordsRef.current = { latitude, longitude };
  useEffect(() => {
    let cancelled = false;
    loadLeaflet().then((L) => {
      if (cancelled || !node.current || mapRef.current) return;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
      });
      const start = coordsRef.current;
      const lat = Number(start.latitude) || 3.139;
      const lng = Number(start.longitude) || 101.6869;
      const map = L.map(node.current, { zoomControl: true }).setView([lat, lng], start.latitude ? 16 : 11);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap" }).addTo(map);
      const place = (nextLat: number, nextLng: number, notify: boolean) => {
        if (!markerRef.current) {
          markerRef.current = L.marker([nextLat, nextLng], { draggable: true }).addTo(map);
          markerRef.current.on("dragend", () => {
            const point = markerRef.current.getLatLng();
            onPinRef.current(point.lat, point.lng);
          });
        } else markerRef.current.setLatLng([nextLat, nextLng]);
        if (notify) onPinRef.current(nextLat, nextLng);
      };
      if (start.latitude && start.longitude) place(Number(start.latitude), Number(start.longitude), false);
      map.on("click", (event: any) => place(event.latlng.lat, event.latlng.lng, true));
      mapRef.current = map;
      window.setTimeout(() => map.invalidateSize(), 150);
    }).catch(() => undefined);
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);
  useEffect(() => {
    const lat = Number(latitude);
    const lng = Number(longitude);
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    if (marker) marker.setLatLng([lat, lng]);
    else if ((window as any).L) {
      markerRef.current = (window as any).L.marker([lat, lng], { draggable: true }).addTo(map);
      markerRef.current.on("dragend", () => {
        const point = markerRef.current.getLatLng();
        onPinRef.current(point.lat, point.lng);
      });
    }
    map.setView([lat, lng], Math.max(map.getZoom(), 15));
  }, [latitude, longitude]);
  return <div ref={node} style={{ height: 460, width: "100%" }} />;
}

function PhotoCropper({ photo, onCancel, onSave }: { photo: { url: string }; onCancel: () => void; onSave: (url: string, size?: { width: number; height: number }) => Promise<void> | void }) {
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ edge: string; x: number; y: number; box: { x: number; y: number; w: number; h: number } } | null>(null);
  const [box, setBox] = useState({ x: 8, y: 8, w: 84, h: 84 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    function move(event: PointerEvent) {
      if (!drag.current || !frame.current) return;
      const bounds = frame.current.getBoundingClientRect();
      const dx = ((event.clientX - drag.current.x) / bounds.width) * 100;
      const dy = ((event.clientY - drag.current.y) / bounds.height) * 100;
      const start = drag.current.box;
      const edge = drag.current.edge;
      let x = start.x;
      let y = start.y;
      let w = start.w;
      let h = start.h;
      if (edge === "move") {
        x = Math.max(0, Math.min(100 - w, start.x + dx));
        y = Math.max(0, Math.min(100 - h, start.y + dy));
      } else {
        if (edge.includes("w")) { x = start.x + dx; w = start.w - dx; }
        if (edge.includes("e")) w = start.w + dx;
        if (edge.includes("n")) { y = start.y + dy; h = start.h - dy; }
        if (edge.includes("s")) h = start.h + dy;
        if (w < 12) { if (edge.includes("w")) x = start.x + start.w - 12; w = 12; }
        if (h < 12) { if (edge.includes("n")) y = start.y + start.h - 12; h = 12; }
        x = Math.max(0, x);
        y = Math.max(0, y);
        if (x + w > 100) w = 100 - x;
        if (y + h > 100) h = 100 - y;
      }
      setBox({ x, y, w, h });
    }
    function end() { drag.current = null; }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
    };
  }, []);
  function begin(event: React.PointerEvent, edge: string) {
    event.preventDefault();
    event.stopPropagation();
    drag.current = { edge, x: event.clientX, y: event.clientY, box: { ...box } };
  }
  async function save() {
    setBusy(true);
    setError("");
    try {
      const image = new Image();
      image.crossOrigin = "anonymous";
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("This photo could not be opened for cropping."));
        image.src = photo.url;
      });
      const canvas = document.createElement("canvas");
      const sx = (box.x / 100) * image.naturalWidth;
      const sy = (box.y / 100) * image.naturalHeight;
      canvas.width = Math.max(1, Math.round((box.w / 100) * image.naturalWidth));
      canvas.height = Math.max(1, Math.round((box.h / 100) * image.naturalHeight));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("This photo could not be cropped.");
      context.drawImage(image, sx, sy, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
      if (!blob) throw new Error("This photo could not be cropped. Upload it again, then crop the new copy.");
      const uploaded = await uploadFile(new File([blob], "cropped.jpg", { type: "image/jpeg" }));
      await onSave(uploaded.url, { width: canvas.width, height: canvas.height });
    } catch (err) {
      setError(err instanceof Error ? err.message : "This photo could not be cropped.");
      setBusy(false);
    }
  }
  const handles = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
  return <div className="cropper">
    <p className="muted">Drag inside the frame to move it. Drag a corner or an edge to change its size.</p>
    <div className="crop-frame" ref={frame}>
      <img src={photo.url} alt="" draggable={false} />
      <div className="crop-box" style={{ left: `${box.x}%`, top: `${box.y}%`, width: `${box.w}%`, height: `${box.h}%` }} onPointerDown={(event) => begin(event, "move")}>
        <span className="crop-grid" />
        {handles.map((edge) => <i key={edge} className={`crop-handle ${edge}`} onPointerDown={(event) => begin(event, edge)} />)}
      </div>
    </div>
    {error && <div className="error-box">{error}</div>}
    <div className="inline-actions"><button type="button" className="btn outline" onClick={onCancel} disabled={busy}>Cancel</button><button type="button" className="btn gold" onClick={save} disabled={busy}>{busy ? "Saving…" : "Use cropped photo"}</button></div>
  </div>;
}

function Wizard({ wizardStep, setWizardStep, notify, go, session, setDirty }: { wizardStep: number; setWizardStep: (n: number) => void; notify: (s: string) => void; go: Go; session: Session; setDirty?: (value: boolean) => void }) {
  const projects = useAllRows("/api/projects");
  const agencies = useAllRows(session.user.kind === "staff" ? "/api/agencies" : null);
  const countries = useQuery("/api/platform/countries");
  const [editId, setEditId] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [id, setId] = useState("");
  const [agencyId, setAgencyId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [areas, setAreas] = useState<any[]>([]);
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoSizes, setPhotoSizes] = useState<Record<string, { width: number; height: number }>>({});
  const [crop, setCrop] = useState<{ url: string; index: number } | null>(null);
  const [videos, setVideos] = useState<string[]>([]);
  const [layoutPlanUrl, setLayoutPlanUrl] = useState("");
  const [pending, setPending] = useState<PendingUpload[]>([]);
  const [dragPhoto, setDragPhoto] = useState<number | null>(null);
  const commitChain = useRef<Promise<void>>(Promise.resolve());
  const uploading = pending.some((item) => !item.failed);
  const [placeQuery, setPlaceQuery] = useState("");
  const [locating, setLocating] = useState(false);
  const [form, setForm] = useState({ title: "", listingType: "SALE", propertyType: "Residence", price: "", currency: "MYR", beds: "1", baths: "1", sizeSqft: "", landAreaSqFt: "", furnishing: "Fully Furnished", availability: "Ready to Move in", description: "", countryId: "", areaId: "", addressPrivate: "", latitude: "", longitude: "", locationPublic: "EXACT" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  function set(key: string, value: string) { setForm((current) => ({ ...current, [key]: value })); setErrors((current) => current[key] ? { ...current, [key]: "" } : current); }
  useEffect(() => { setEditId(new URLSearchParams(window.location.search).get("edit") || ""); }, []);
  // Leaving with unsaved edits asks first (sidebar links, Back, browser close). The baseline is taken once the form has loaded.
  const snapshot = JSON.stringify({ form, agencyId, projectId, photos, videos, layoutPlanUrl });
  const savedSnapshot = useRef<string | null>(null);
  const editing = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("edit");
  useEffect(() => {
    if (savedSnapshot.current === null && (editing ? loaded : Boolean(form.countryId))) savedSnapshot.current = snapshot;
    setDirty?.(savedSnapshot.current !== null && savedSnapshot.current !== snapshot);
  }, [snapshot, loaded]);
  useEffect(() => () => setDirty?.(false), []);
  function markSaved() { savedSnapshot.current = snapshot; setDirty?.(false); }
  useEffect(() => {
    if (!editId || loaded) return;
    api(`/api/properties/${editId}`).then((row) => {
      setId(row.id);
      setAgencyId(row.agency?.id || "");
      setProjectId(row.project?.id || "");
      setPhotos(row.imageUrls?.length ? row.imageUrls : (row.photos || []).map((photo: any) => photo.url));
      const sizes: Record<string, { width: number; height: number }> = {};
      (row.photos || []).forEach((photo: any) => { if (photo?.url) sizes[photo.url] = { width: Number(photo.width) || 0, height: Number(photo.height) || 0 }; });
      setPhotoSizes(sizes);
      setVideos(row.videoUrls || []);
      setLayoutPlanUrl(row.layoutPlanUrl || "");
      setForm({
        title: row.title || "", listingType: row.listingType || "SALE", propertyType: row.propertyType || "Residence",
        price: row.price != null ? String(row.price) : "", currency: row.currency || "MYR", beds: String(row.beds ?? 1), baths: String(row.baths ?? 1),
        sizeSqft: row.sizeSqft != null ? String(row.sizeSqft) : "", landAreaSqFt: row.landAreaSqFt != null ? String(row.landAreaSqFt) : "",
        furnishing: row.furnishing || "Fully Furnished", availability: row.availability || "Ready to Move in", description: row.description || "",
        countryId: row.countryId || "", areaId: row.areaId || "", addressPrivate: row.addressPrivate || "",
        latitude: row.latitude != null ? String(row.latitude) : "", longitude: row.longitude != null ? String(row.longitude) : "",
        locationPublic: row.locationPublic === "APPROXIMATE" ? "APPROXIMATE" : "EXACT",
      });
      setLoaded(true);
    }).catch((error) => notify(error instanceof Error ? error.message : "Could not open this listing"));
  }, [editId, loaded]);
  useEffect(() => {
    if (form.countryId || !Array.isArray(countries.data) || editId) return;
    const malaysia = countries.data.find((row: any) => row.code === "MY") || countries.data[0];
    if (malaysia) setForm((current) => ({ ...current, countryId: malaysia.id, currency: malaysia.currency || current.currency }));
  }, [countries.data, form.countryId, editId]);
  useEffect(() => {
    if (!form.countryId) { setAreas([]); return; }
    api(`/areas?countryId=${encodeURIComponent(form.countryId)}`).then((rows) => setAreas(Array.isArray(rows) ? rows : [])).catch(() => setAreas([]));
  }, [form.countryId]);
  function listingBody() {
    const country = (countries.data || []).find((row: any) => row.id === form.countryId);
    const area = areas.find((row) => row.id === form.areaId);
    return {
      ...form, projectId: projectId || null, agencyId: agencyId || undefined,
      price: Number(form.price || 0), beds: Number(form.beds || 0), baths: Number(form.baths || 0),
      sizeSqft: form.sizeSqft ? Number(form.sizeSqft) : undefined, landAreaSqFt: form.landAreaSqFt ? Number(form.landAreaSqFt) : undefined,
      latitude: form.latitude ? Number(form.latitude) : undefined, longitude: form.longitude ? Number(form.longitude) : undefined,
      countryName: country?.name, area: area?.name, city: area?.name || country?.name,
      imageUrls: photos, imageMeta: photos.map((url) => ({ url, width: photoSizes[url]?.width || 0, height: photoSizes[url]?.height || 0 })), videoUrls: videos, layoutPlanUrl,
    };
  }
  function areaError(value: string, label: string) {
    if (!value.trim()) return "";
    const amount = Number(value);
    return Number.isFinite(amount) && amount > 0 ? "" : `${label} must be a number greater than zero.`;
  }
  function checkDetails() {
    const next: Record<string, string> = {
      title: requiredText(form.title, "Property title", 3),
      price: priceError(form.price),
      currency: /^[A-Za-z]{3}$/.test(form.currency.trim()) ? "" : "Use a 3-letter currency code, for example MYR.",
      sizeSqft: areaError(form.sizeSqft, "Floor area"),
      landAreaSqFt: areaError(form.landAreaSqFt, "Land area"),
      agencyId: session.user.kind === "staff" && !agencyId && !id ? "Choose the agency that owns this listing." : "",
    };
    setErrors((current) => ({ ...current, ...next }));
    if (Object.values(next).some(Boolean)) { setWizardStep(1); throw new Error("Check the highlighted fields."); }
  }
  async function saveDetails() {
    checkDetails();
    const body = listingBody();
    const row = id ? await api(`/api/properties/${id}`, { method: "PATCH", body }) : await api("/api/properties", { method: "POST", body });
    setId(row.id);
    return row.id as string;
  }
  function patchPending(itemId: string, next: Partial<PendingUpload>) { setPending((list) => list.map((item) => (item.id === itemId ? { ...item, ...next } : item))); }
  function dropPending(item: PendingUpload) { if (item.preview) URL.revokeObjectURL(item.preview); setPending((list) => list.filter((row) => row.id !== item.id)); }
  async function uploadOne(item: PendingUpload) {
    patchPending(item.id, { failed: false, progress: 0 });
    // Uploads run in parallel, but results are committed in the order the files were picked.
    const upload = uploadFile(item.file, (ratio) => patchPending(item.id, { progress: ratio }));
    const turn = commitChain.current.then(() => upload);
    commitChain.current = turn.then(() => undefined, () => undefined);
    try {
      const { url } = await turn;
      if (item.kind === "photo") {
        const size = await new Promise<{ width: number; height: number }>((resolve) => {
          const image = new Image();
          image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight });
          image.onerror = () => resolve({ width: 0, height: 0 });
          image.src = url;
        });
        setPhotoSizes((current) => ({ ...current, [url]: size }));
        setPhotos((current) => [...current, url].slice(0, 15));
      }
      if (item.kind === "video") setVideos((current) => [...current, url].slice(0, 5));
      if (item.kind === "plan") setLayoutPlanUrl(url);
      dropPending(item);
    } catch (error) {
      patchPending(item.id, { failed: true });
      notify(error instanceof Error ? error.message : "Upload failed");
    }
  }
  function addFiles(kind: MediaKind, list?: FileList | null) {
    if (!list?.length) return;
    const accept = kind === "photo" ? /^image\// : kind === "video" ? /^video\// : /^(image\/|application\/pdf$)/;
    let files = [...list].filter((file) => accept.test(file.type));
    if (files.length < list.length) notify(kind === "photo" ? "Only image files can be added as photos." : kind === "video" ? "Only video files can be added here." : "The layout plan must be a PDF or an image.");
    const queued = pending.filter((item) => item.kind === kind && !item.failed).length;
    if (kind === "photo" && photos.length + queued + files.length > 15) { notify("A listing can have up to 15 photos."); files = files.slice(0, Math.max(0, 15 - photos.length - queued)); }
    if (kind === "video" && videos.length + queued + files.length > 5) { notify("A listing can have up to 5 videos."); files = files.slice(0, Math.max(0, 5 - videos.length - queued)); }
    if (kind === "plan") { files = files.slice(0, 1); pending.filter((item) => item.kind === "plan").forEach(dropPending); }
    const items: PendingUpload[] = files.map((file) => ({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, kind, file, name: file.name, size: file.size, progress: 0, preview: file.type === "application/pdf" ? "" : URL.createObjectURL(file) }));
    setPending((list) => [...list, ...items]);
    items.forEach(uploadOne);
  }
  function movePhoto(from: number, to: number) {
    if (from === to) return;
    setPhotos((current) => { const next = [...current]; const [row] = next.splice(from, 1); next.splice(to, 0, row); return next; });
  }
  async function applyPin(lat: number, lng: number) {
    const point = { latitude: lat.toFixed(6), longitude: lng.toFixed(6) };
    setForm((current) => ({ ...current, ...point }));
    try {
      const data = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`).then((response) => response.json());
      const address = String(data.display_name || "");
      const areaName = data.address?.suburb || data.address?.neighbourhood || data.address?.city_district || data.address?.town || data.address?.city || "";
      const match = areas.find((row) => row.name.toLowerCase() === String(areaName).toLowerCase())
        || areas.find((row) => address.toLowerCase().includes(String(row.name).toLowerCase()));
      setForm((current) => ({ ...current, ...point, addressPrivate: address || current.addressPrivate, areaId: match?.id || current.areaId }));
      setErrors((current) => ({ ...current, addressPrivate: address ? "" : current.addressPrivate, areaId: match ? "" : current.areaId }));
      if (address) setPlaceQuery(address);
    } catch {
      setForm((current) => ({ ...current, ...point }));
    }
  }
  async function findPlace() {
    const country = (countries.data || []).find((row: any) => row.id === form.countryId);
    const query = placeQuery.trim() || form.addressPrivate.trim();
    if (!query) return notify("Type an address, then find it on the map.");
    setLocating(true);
    try {
      const params = new URLSearchParams({ q: country?.name ? `${query}, ${country.name}` : query, format: "json", limit: "1" });
      if (country?.code) params.set("countrycodes", String(country.code).toLowerCase());
      const rows = await fetch(`https://nominatim.openstreetmap.org/search?${params}`).then((response) => response.json());
      const hit = Array.isArray(rows) ? rows[0] : null;
      if (!hit?.lat) return notify("That address was not found. Click the map to drop the pin.");
      await applyPin(Number(hit.lat), Number(hit.lon));
    } catch {
      notify("Could not search that address. Click the map to drop the pin.");
    } finally {
      setLocating(false);
    }
  }
  function useMyLocation() {
    if (!navigator.geolocation) return notify("This browser cannot share your location. Click the map to drop the pin.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => { applyPin(position.coords.latitude, position.coords.longitude).finally(() => setLocating(false)); },
      () => { setLocating(false); notify("Allow location access, or click the map to drop the pin."); },
    );
  }
  async function next() {
    try {
      if (wizardStep === 1) checkDetails();
      if (wizardStep === 2) {
        const next = {
          countryId: form.countryId ? "" : "Choose a country.",
          areaId: form.areaId ? "" : "Choose an area.",
          addressPrivate: requiredText(form.addressPrivate, "Address", 3),
          pin: form.latitude && form.longitude ? "" : "Pin the property on the map.",
        };
        setErrors((current) => ({ ...current, ...next }));
        if (Object.values(next).some(Boolean)) throw new Error("Check the highlighted fields.");
      }
      if (wizardStep === 3 && uploading) throw new Error("Wait for the uploads to finish.");
      if (wizardStep === 3 && !photos.length) throw new Error("Upload at least one property photo.");
      const propertyId = id || await saveDetails();
      if (!id) setId(propertyId);
      if (wizardStep < 4) { await api(`/api/properties/${propertyId}`, { method: "PATCH", body: listingBody() }); markSaved(); setWizardStep(wizardStep + 1); }
      else { const row = await api(`/api/properties/${propertyId}/submit`, { method: "POST", body: {} }); markSaved(); notify(`${row.reference} is now ${pretty(row.publication)}.`); go("property", row.id); }
    } catch (error) { notify(error instanceof Error ? error.message : "Could not save the listing"); }
  }
  const labels = ["Details", "Location", "Photos & video", "Review"];
  const cover = photos[0] || "";
  return <><Head code={`${String(wizardStep + 2).padStart(2, "0")} / 22`} title={id ? "Edit property" : "Add property"} sub="Same fields as the PlaceIn app. Photos, videos and the layout plan upload to this backend and show on the listing." crumb={<button className="btn ghost sm" onClick={() => go("properties")}><Icons.ArrowLeft size={14} /> Back to properties</button>} />
    <div className="steps">{labels.map((label, index) => <div key={label} className={index + 1 === wizardStep ? "current" : index + 1 < wizardStep ? "done" : ""}><b>{index + 1 < wizardStep ? "✓" : index + 1}</b><span>{label}</span></div>)}</div>
    <div className="editor-layout">
      <section className="card panel">
        <h2>{labels[wizardStep - 1]}</h2>
        {wizardStep === 1 && <div className="form">
          {session.user.kind === "staff" && !id && <Field label="Agency" required error={errors.agencyId} className="full"><select value={agencyId} onChange={(event) => { setAgencyId(event.target.value); setErrors((current) => ({ ...current, agencyId: "" })); }}><option value="">Choose an agency</option>{(agencies.data?.data || []).map((row: any) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></Field>}
          <Field label="Property title" required error={errors.title} className="full"><input value={form.title} maxLength={120} onChange={(event) => set("title", event.target.value)} /></Field>
          <label>Listing type<select value={form.listingType} onChange={(event) => set("listingType", event.target.value)}><option value="SALE">For sale</option><option value="RENT">For rent</option></select></label>
          <label>Property type<select value={form.propertyType} onChange={(event) => set("propertyType", event.target.value)}>{["Residence", "Apartment", "Villa", "Investment"].map((item) => <option key={item}>{item}</option>)}</select></label>
          <Field label="Price" required error={errors.price || (form.price && priceError(form.price)) || ""}><input value={form.price} inputMode="decimal" maxLength={15} placeholder="Greater than zero" onChange={(event) => set("price", event.target.value)} /></Field>
          <Field label="Currency" required error={errors.currency}><input value={form.currency} maxLength={3} onChange={(event) => set("currency", event.target.value.toUpperCase())} /></Field>
          <label>Bedrooms<select value={form.beds} onChange={(event) => set("beds", event.target.value)}>{["1", "2", "3", "4", "5", "6"].map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>Bathrooms<select value={form.baths} onChange={(event) => set("baths", event.target.value)}>{["1", "2", "3", "4", "5"].map((item) => <option key={item}>{item}</option>)}</select></label>
          <Field label="Floor area (sq ft)" error={errors.sizeSqft}><input value={form.sizeSqft} inputMode="decimal" maxLength={10} onChange={(event) => set("sizeSqft", event.target.value)} /></Field>
          <Field label="Land area (sq ft)" error={errors.landAreaSqFt}><input value={form.landAreaSqFt} inputMode="decimal" maxLength={10} onChange={(event) => set("landAreaSqFt", event.target.value)} /></Field>
          <label>Furnishing<select value={form.furnishing} onChange={(event) => set("furnishing", event.target.value)}>{["Fully Furnished", "Partially Furnished", "Unfurnished"].map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>Availability<select value={form.availability} onChange={(event) => set("availability", event.target.value)}>{["Ready to Move in", "Under Construction", "Pre Launch"].map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="full">Description<textarea value={form.description} maxLength={5000} onChange={(event) => set("description", event.target.value)} /><small className="muted">{form.description.length}/5000</small></label>
        </div>}
        {wizardStep === 2 && <div className="form">
          <Field label="Country" required error={errors.countryId}><select value={form.countryId} onChange={(event) => { const row = (countries.data || []).find((item: any) => item.id === event.target.value); setForm((current) => ({ ...current, countryId: event.target.value, areaId: "", currency: row?.currency || current.currency })); setErrors((current) => ({ ...current, countryId: "" })); }}><option value="">Choose a country</option>{(countries.data || []).map((row: any) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></Field>
          <Field label="Area" required error={errors.areaId}><select value={form.areaId} onChange={(event) => set("areaId", event.target.value)}><option value="">Choose an area</option>{areas.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></Field>
          <label className="full">Search address<input value={placeQuery} maxLength={200} placeholder="Street, building, or postcode" onChange={(event) => setPlaceQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); findPlace(); } }} /></label>
          <div className="full inline-actions"><button type="button" className="btn gold" disabled={locating} onClick={findPlace}>{locating ? "Finding…" : "Find on map"}</button><button type="button" className="btn outline" disabled={locating} onClick={useMyLocation}>Use my location</button></div>
          <Field label="Address" required error={errors.addressPrivate} className="full"><input value={form.addressPrivate} maxLength={300} onChange={(event) => set("addressPrivate", event.target.value)} /></Field>
          <label className="full">Public location<select value={form.locationPublic} onChange={(event) => set("locationPublic", event.target.value)}><option value="EXACT">Show the exact pin</option><option value="APPROXIMATE">Show only the approximate area</option></select></label>
          <p className={`full ${errors.pin && !(form.latitude && form.longitude) ? "field-error" : "muted"}`}>{form.latitude && form.longitude ? `Pinned at ${form.latitude}, ${form.longitude}. ${form.locationPublic === "APPROXIMATE" ? "Buyers see the area, not this exact point." : "Buyers see this exact point."}` : "Click the map or drag the pin. That point is saved as the property location."}</p>
          <label className="full">Project<select value={projectId} onChange={(event) => setProjectId(event.target.value)}><option value="">No project</option>{(projects.data?.data || []).map((row: any) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
        </div>}
        {wizardStep === 3 && <div className="media-steps">
          <MediaZone icon="Image" title="Photos" hint="The first photo is the cover buyers see. Drag tiles to reorder." count={`${photos.length}/15`} accept="image/*" multiple label="Drag photos here or" small="JPG, PNG or WebP · up to 15 photos" compact={photos.length > 0 || pending.some((item) => item.kind === "photo")} full={photos.length >= 15} onFiles={(files) => addFiles("photo", files)}>
            {photos.map((url, index) => <div key={url} draggable className={`media-tile${index === 0 ? " cover" : ""}${dragPhoto === index ? " dragging" : ""}`} onDragStart={(event) => { setDragPhoto(index); event.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => setDragPhoto(null)} onDragOver={(event) => { if (dragPhoto !== null) event.preventDefault(); }} onDrop={(event) => { event.preventDefault(); if (dragPhoto !== null) movePhoto(dragPhoto, index); setDragPhoto(null); }}>
              <img alt={`Photo ${index + 1}`} src={url} draggable={false} />
              {index === 0 ? <span className="media-badge gold"><Icons.Star size={12} fill="currentColor" /> Cover</span> : <span className="media-badge">{index + 1}</span>}
              <span className="media-grip"><Icons.GripVertical size={14} /></span>
              <div className="media-actions">{index > 0 && <button type="button" onClick={() => movePhoto(index, 0)}><Icons.Star size={13} /> Make cover</button>}<button type="button" onClick={() => setCrop({ url, index })}><Icons.Crop size={13} /> Crop</button><button type="button" className="danger" aria-label="Remove photo" onClick={() => setPhotos((current) => current.filter((item) => item !== url))}><Icons.Trash2 size={14} /></button></div>
            </div>)}
            {pending.filter((item) => item.kind === "photo").map((item) => <PendingTile key={item.id} item={item} onRetry={() => uploadOne(item)} onRemove={() => dropPending(item)} />)}
          </MediaZone>
          <MediaZone icon="Video" title="Videos" hint="Walkthroughs and tours that play on the listing." count={`${videos.length}/5`} accept="video/*" multiple label="Drag videos here or" small="MP4, MOV or WebM · up to 5 videos" compact={videos.length > 0 || pending.some((item) => item.kind === "video")} full={videos.length >= 5} onFiles={(files) => addFiles("video", files)}>
            {videos.map((url, index) => <div key={url} className="media-tile video">
              <video src={url} muted playsInline preload="metadata" onMouseEnter={(event) => { event.currentTarget.play().catch(() => {}); }} onMouseLeave={(event) => { event.currentTarget.pause(); event.currentTarget.currentTime = 0; }} />
              <span className="media-play"><Icons.Play size={16} fill="currentColor" /></span>
              <span className="media-badge">Video {index + 1}</span>
              <div className="media-actions"><a href={url} target="_blank" rel="noreferrer"><Icons.ExternalLink size={13} /> Open</a><button type="button" className="danger" aria-label="Remove video" onClick={() => setVideos((current) => current.filter((item) => item !== url))}><Icons.Trash2 size={14} /></button></div>
            </div>)}
            {pending.filter((item) => item.kind === "video").map((item) => <PendingTile key={item.id} item={item} onRetry={() => uploadOne(item)} onRemove={() => dropPending(item)} />)}
          </MediaZone>
          <MediaZone icon="FileText" title="Layout plan" hint="Optional floor plan buyers can open from the listing." count={layoutPlanUrl ? "1/1" : "Optional"} accept="application/pdf,image/*" label="Drag a PDF or image here or" small="PDF, JPG or PNG · one file" compact={!!layoutPlanUrl || pending.some((item) => item.kind === "plan")} full={!!layoutPlanUrl} onFiles={(files) => addFiles("plan", files)}>
            {layoutPlanUrl && !pending.some((item) => item.kind === "plan") && <div className="media-file">
              {/\.pdf($|\?)/i.test(layoutPlanUrl) ? <span className="media-file-icon"><Icons.FileText size={22} /></span> : <img alt="Layout plan" src={layoutPlanUrl} />}
              <div><b>Layout plan</b><small>{decodeURIComponent(layoutPlanUrl.split("/").pop()?.split("?")[0] || "Uploaded file")}</small></div>
              <a className="btn outline sm" href={layoutPlanUrl} target="_blank" rel="noreferrer"><Icons.ExternalLink size={14} /> Open</a>
              <button type="button" className="btn ghost sm danger" onClick={() => setLayoutPlanUrl("")}><Icons.Trash2 size={14} /> Remove</button>
            </div>}
            {pending.filter((item) => item.kind === "plan").map((item) => <PendingTile key={item.id} item={item} wide onRetry={() => uploadOne(item)} onRemove={() => dropPending(item)} />)}
          </MediaZone>
          {crop && <PhotoCropper photo={crop} onCancel={() => setCrop(null)} onSave={async (url, size) => { setPhotoSizes((rows) => ({ ...rows, [url]: size || { width: 0, height: 0 } })); setPhotos((rows) => rows.map((item, index) => index === crop.index ? url : item)); setCrop(null); }} />}
        </div>}
        {wizardStep === 4 && <div className="ready">
          <p><Icons.CircleCheck /> {form.title || "Untitled property"}</p>
          <p><Icons.CircleCheck /> {form.listingType === "SALE" ? "For sale" : "For rent"} · {form.propertyType} · {form.furnishing}</p>
          <p><Icons.CircleCheck /> {form.currency} {Number(form.price || 0).toLocaleString()} · {form.beds} beds · {form.baths} baths</p>
          <p><Icons.CircleCheck /> {photos.length} photos · {videos.length} videos · {layoutPlanUrl ? "layout plan" : "no layout plan"}</p>
          <p>Submit publishes the listing, or sends it for approval when the agency requires it. The app reads this same listing.</p>
        </div>}
        <div className="flow-actions"><button className="btn outline" onClick={() => setWizardStep(Math.max(1, wizardStep - 1))}><Icons.ArrowLeft size={16} /> Back</button><span /><button className="btn outline" onClick={() => saveDetails().then(() => { markSaved(); notify("Draft saved."); }).catch((error) => notify(error.message))}>Save draft</button><button className="btn gold" disabled={wizardStep === 3 && uploading} onClick={next}>{wizardStep === 3 && uploading ? "Uploading…" : wizardStep === 4 ? "Submit for approval" : "Continue"} <Icons.ArrowRight size={16} /></button></div>
      </section>
      <aside className="card panel property-preview">
        {wizardStep === 2 ? <div className="map-card"><PinMap latitude={form.latitude} longitude={form.longitude} onPin={(lat, lng) => { applyPin(lat, lng); }} /></div> : <><h2>Listing preview</h2><div className="shot" style={{ backgroundImage: cover ? `url(${cover})` : undefined }} /><h3>{form.title || "Untitled property"}</h3><p>{form.propertyType} · {form.beds} beds · {form.baths} baths · {Number(form.sizeSqft || 0).toLocaleString()} sq ft</p><p><b>{money(Number(form.price || 0), form.currency)}</b></p><p>{form.furnishing} · {form.availability}</p><Badge status={photos.length ? "PASS" : "PENDING"}>{photos.length ? `${photos.length} photos` : "Photo required"}</Badge></>}
        {wizardStep === 2 && <Note>Click the map or drag the pin, the same way the app does. The pin is the latitude and longitude saved on the listing.</Note>}
      </aside>
    </div></>;
}

type MediaKind = "photo" | "video" | "plan";
type PendingUpload = { id: string; kind: MediaKind; file: File; name: string; size: number; preview: string; progress: number; failed?: boolean };

function MediaZone({ icon, title, hint, count, accept, multiple, label, small, compact, full, onFiles, children }: { icon: "Image" | "Video" | "FileText"; title: string; hint: string; count: string; accept: string; multiple?: boolean; label: string; small: string; compact: boolean; full: boolean; onFiles: (files: FileList | null) => void; children: React.ReactNode }) {
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const Icon = Icons[icon];
  return <section className="media-zone">
    <header><span className="media-zone-icon"><Icon size={18} /></span><div><h3>{title}</h3><small>{hint}</small></div><em className={full ? "full" : ""}>{count}</em></header>
    {!full && <div role="button" tabIndex={0} className={`media-drop${compact ? " compact" : ""}${over ? " over" : ""}`} onClick={() => inputRef.current?.click()} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); inputRef.current?.click(); } }} onDragOver={(event) => { if (!event.dataTransfer.types.includes("Files")) return; event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(event) => { event.preventDefault(); setOver(false); onFiles(event.dataTransfer.files); }}>
      <span className="media-drop-icon"><Icons.CloudUpload size={compact ? 20 : 26} /></span>
      <div><b>{over ? "Drop to upload" : <>{label} <span>browse</span></>}</b><small>{small}</small></div>
      {compact && <span className="btn outline sm"><Icons.Plus size={14} /> Add</span>}
      <input ref={inputRef} hidden type="file" accept={accept} multiple={multiple} onChange={(event) => { onFiles(event.target.files); event.target.value = ""; }} />
    </div>}
    {compact && <div className={icon === "FileText" ? "media-list" : "media-grid"}>{children}</div>}
  </section>;
}

function PendingTile({ item, wide, onRetry, onRemove }: { item: PendingUpload; wide?: boolean; onRetry: () => void; onRemove: () => void }) {
  const percent = Math.round(item.progress * 100);
  const thumb = item.kind === "video" ? <video src={item.preview} muted playsInline preload="metadata" /> : item.preview ? <img alt="" src={item.preview} /> : <span className="media-file-icon"><Icons.FileText size={22} /></span>;
  const status = item.failed
    ? <div className="media-status"><Icons.TriangleAlert size={18} /><b>Upload failed</b><div><button type="button" onClick={onRetry}><Icons.RotateCw size={13} /> Retry</button><button type="button" onClick={onRemove}>Remove</button></div></div>
    : <div className="media-status"><Icons.LoaderCircle size={18} className="spin" /><b>{percent}%</b><span className="progress"><i style={{ width: `${Math.max(4, percent)}%` }} /></span></div>;
  if (wide) return <div className={`media-file pending${item.failed ? " failed" : ""}`}>{thumb}<div><b>{item.name}</b><small>{item.failed ? "Upload failed" : `Uploading · ${percent}%`}</small>{!item.failed && <span className="progress"><i style={{ width: `${Math.max(4, percent)}%` }} /></span>}</div>{item.failed && <button type="button" className="btn outline sm" onClick={onRetry}><Icons.RotateCw size={14} /> Retry</button>}<button type="button" className="btn ghost sm" onClick={onRemove}>Remove</button></div>;
  return <div className={`media-tile pending${item.failed ? " failed" : ""}`} title={item.name}>{thumb}{status}</div>;
}

function Reels({ go, session }: { go: Go; session: Session }) {
  const staff = session.user.kind === "staff";
  const list = useUrlList(["q", "page"]);
  const page = Number(list.values.page || 1);
  const [playing, setPlaying] = useState<any>(null);
  const state = useQuery(list.ready ? `/api/reels?page=${page}&pageSize=${staff ? 6 : 12}&q=${encodeURIComponent(list.values.q)}` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  return <><Head code={screenLabel(staff, "08", "09")} title={staff ? "Reels and videos" : "Reels library"} sub="Upload a video, link one of your listings, and add a caption. The same reel shows in the app.">
    {staff && <button className="btn outline" onClick={() => go("approvals")}>Review flagged media</button>}
    <button className="btn gold" onClick={() => go("upload")}><Icons.Plus size={16} /> Upload reel</button>
  </Head>
    <div className="filters"><input value={list.values.q} placeholder="Search by caption, property or agent" onChange={(event) => list.setValue("q", event.target.value)} />{list.values.q && <button className="btn ghost sm" onClick={list.clear}>Clear filters</button>}</div>
    <Gate state={view}>{(data) => <><div className="reel-grid">{data.data.map((row: any) => <article className="card reel-card" key={row.id}><div className="reel-cover" style={{ backgroundImage: `url(${row.coverUrl})` }}><button className="play" type="button" aria-label={`Play ${row.caption || "reel"}`} onClick={() => row.videoUrl ? setPlaying(row) : undefined}><Icons.Play size={16} /></button><Badge status={row.publication}>{pretty(row.publication)}</Badge></div><div className="pad"><h3>{row.caption}</h3><p>{row.property?.title || "No property"} · {row.agency?.name}</p><div className="media-metrics"><span><b>{Number(row.plays || 0).toLocaleString()}</b> Plays</span><span><b>{row.likes}</b> Likes</span><span><b>{row.saves}</b> Saves</span><span><b>{row.completionRate == null ? "—" : `${Math.round(Number(row.completionRate) <= 1 ? Number(row.completionRate) * 100 : Number(row.completionRate))}%`}</b> Completion</span><span><b>{row.watchTimeSec ? `${Math.round(Number(row.watchTimeSec) / 60)}m` : "—"}</b> Watch</span><span><b>{row.enquiries || 0}</b> Enquiries</span></div><div className="inline-actions"><Who name={row.agent?.name || row.agency?.name} /><Badge status={row.processing}>{pretty(row.processing)}</Badge><button className="btn outline sm" onClick={() => go("upload", row.id)}>Edit</button></div>{staff && row.processing !== "READY" && row.processing !== "COMPLETE" && <div className="warning"><Icons.TriangleAlert size={16} /><span>Check resolution and quality before this can be published.</span></div>}</div></article>)}</div><Pager data={data} page={page} setPage={(next) => list.setValue("page", String(next))} /></>}</Gate>
    {playing && <div className="reel-lightbox" onClick={() => setPlaying(null)}><video src={playing.videoUrl} poster={playing.coverUrl} controls autoPlay playsInline onClick={(event) => event.stopPropagation()} /></div>}
  </>;
}
function bytesLabel(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function reelClock(seconds: number) {
  const whole = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(whole / 60)).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
}

function readVideoFile(file: File) {
  return new Promise<{ width: number; height: number; duration: number; url: string }>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => resolve({ width: video.videoWidth, height: video.videoHeight, duration: video.duration, url });
    video.onerror = () => { URL.revokeObjectURL(url); reject(new Error("This video could not be read.")); };
    video.src = url;
  });
}

function UploadReel({ notify, go }: { notify: (s: string) => void; go: Go }) {
  const properties = useAllRows("/api/properties");
  const agents = useAllRows("/api/agents");
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewRef = useRef("");
  const [caption, setCaption] = useState("");
  const [propertyId, setPropertyId] = useState("");
  const [agentId, setAgentId] = useState("");
  const [openProperties, setOpenProperties] = useState(false);
  const [openAgents, setOpenAgents] = useState(false);
  const [videoUrl, setVideoUrl] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [frames, setFrames] = useState<string[]>([]);
  const [previewUrl, setPreviewUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileSize, setFileSize] = useState(0);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [checks, setChecks] = useState({ formatOk: false, sizeOk: false, width: 0, height: 0, duration: Number.NaN, read: false });
  const [saved, setSaved] = useState<{ id: string; signature: string } | null>(null);
  const [editingId, setEditingId] = useState("");
  const detail = useQuery(propertyId ? `/api/properties/${propertyId}` : null);
  const rows = properties.data?.data || [];
  const property = rows.find((row: any) => row.id === propertyId);
  const agentRows = agents.data?.data || [];
  const agent = agentRows.find((row: any) => row.id === agentId);
  const photos = detail.data?.id === propertyId ? [...(detail.data.photos || [])].sort((a: any, b: any) => Number(b.isCover) - Number(a.isCover)) : [];
  const covers = [...frames.map((url) => ({ url, key: url })), ...photos.map((photo: any) => ({ url: photo.url, key: photo.id }))];
  const resolutionOk = checks.read && checks.width > 0 && checks.height > 0;
  const durationOk = checks.read && Number.isFinite(checks.duration) && checks.duration >= 3 && checks.duration <= 90;
  const chosen = Boolean(fileName || videoUrl);
  const passes = chosen && checks.formatOk && checks.sizeOk && checks.read && resolutionOk && durationOk;
  const signature = JSON.stringify({ caption: caption.trim(), propertyId, agentId, videoUrl, coverUrl });

  useEffect(() => { previewRef.current = previewUrl; }, [previewUrl]);
  useEffect(() => () => { if (previewRef.current) URL.revokeObjectURL(previewRef.current); }, []);
  useEffect(() => { if (property?.agent?.id) setAgentId(property.agent.id); }, [property?.agent?.id]);
  useEffect(() => {
    const edit = new URLSearchParams(window.location.search).get("edit");
    if (!edit) return;
    setEditingId(edit);
    api(`/api/reels/${edit}`).then((row) => {
      setCaption(row.caption || "");
      setPropertyId(row.property?.id || "");
      setAgentId(row.agent?.id || "");
      setVideoUrl(row.videoUrl || "");
      setCoverUrl(row.coverUrl || "");
      setPreviewUrl(row.videoUrl || "");
      setFileName(row.videoUrl ? "Current video" : "");
      setChecks({ formatOk: true, sizeOk: true, width: row.width || 0, height: row.height || 0, duration: row.durationSec || 0, read: Boolean(row.videoUrl) });
    }).catch((error) => notify(error instanceof Error ? error.message : "Could not open this reel"));
  }, []);

  async function onFile(file?: File) {
    if (!file) return;
    setVideoUrl("");
    setProgress(0);
    setPlaying(false);
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    const formatOk = /^(video\/mp4|video\/quicktime|video\/webm)$/.test(file.type) || /\.(mp4|mov|webm)$/i.test(file.name);
    const sizeOk = file.size <= 100 * 1024 * 1024;
    setFileName(file.name);
    setFileSize(file.size);
    let meta: { width: number; height: number; duration: number; url: string };
    try {
      meta = await readVideoFile(file);
    } catch (error) {
      setPreviewUrl("");
      setChecks({ formatOk, sizeOk, width: 0, height: 0, duration: Number.NaN, read: false });
      notify(error instanceof Error ? error.message : "This video could not be read.");
      return;
    }
    setPreviewUrl(meta.url);
    setChecks({ formatOk, sizeOk, width: meta.width, height: meta.height, duration: meta.duration, read: true });
    const meetsRules = formatOk && sizeOk && meta.width > 0 && meta.height > 0 && meta.duration >= 3 && meta.duration <= 90;
    if (!meetsRules) {
      notify("This video does not meet the reel rules, so it was not stored.");
      return;
    }
    setUploading(true);
    try {
      const stored = await uploadFile(file, setProgress);
      setVideoUrl(stored.url);
      setFileName(stored.originalName || file.name);
      setFileSize(stored.size || file.size);
      setProgress(1);
      notify("");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function useFrame() {
    const node = videoRef.current;
    if (!node || !node.videoWidth) {
      notify("Wait until the preview is ready, then use the current frame.");
      return;
    }
    setCapturing(true);
    try {
      if (node.readyState < 2 || node.currentTime === 0) {
        await new Promise<void>((resolve, reject) => {
          const timer = window.setTimeout(() => reject(new Error("Could not read this frame.")), 2500);
          node.addEventListener("seeked", () => { window.clearTimeout(timer); resolve(); }, { once: true });
          node.currentTime = Math.min(0.12, Math.max((node.duration || 1) / 2, 0));
        });
      }
      const blob = await new Promise<Blob>((resolve, reject) => {
        const canvas = document.createElement("canvas");
        canvas.width = node.videoWidth;
        canvas.height = node.videoHeight;
        const context = canvas.getContext("2d");
        if (!context) { reject(new Error("Could not read this frame.")); return; }
        context.drawImage(node, 0, 0);
        canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Could not read this frame.")), "image/jpeg", 0.92);
      });
      const stored = await uploadFile(new File([blob], "reel-cover.jpg", { type: "image/jpeg" }));
      setFrames((current) => [stored.url, ...current.filter((url) => url !== stored.url)]);
      setCoverUrl(stored.url);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not use this frame");
    } finally {
      setCapturing(false);
    }
  }

  function togglePlay() {
    const node = videoRef.current;
    if (!node) return;
    if (node.paused) node.play().then(() => setPlaying(true)).catch(() => notify("This preview could not play in the browser."));
    else { node.pause(); setPlaying(false); }
  }

  async function save(submit: boolean) {
    if (caption.length > 300) return notify("Caption must be 300 characters or fewer.");
    if (!propertyId) return notify("Link this reel to a property.");
    if (uploading) return notify("Wait for the video upload to finish.");
    if (submit && !videoUrl) return notify("Upload a video before submitting.");
    if (submit && !passes && !editingId) return notify("Use an MP4, MOV or WebM between 3 and 90 seconds and under 100 MB.");
    setBusy(true);
    try {
      const body = {
        caption: caption.trim(), propertyId, agencyId: property?.agency?.id, agentId: agentId || undefined,
        videoUrl: videoUrl || undefined, coverUrl: coverUrl || undefined,
        durationSec: Number.isFinite(checks.duration) ? Math.round(checks.duration) : undefined,
        width: checks.width || undefined, height: checks.height || undefined,
      };
      let id = editingId || (saved && saved.signature === signature ? saved.id : "");
      if (editingId) await api(`/api/reels/${editingId}`, { method: "PATCH", body });
      else if (!id) {
        const created = await api("/api/reels", { method: "POST", body });
        id = created.id;
        setSaved({ id, signature });
      }
      if (!submit) {
        notify(editingId ? "Reel updated." : "Draft saved.");
        return;
      }
      const submitted = await api(`/api/reels/${id}/submit`, { method: "POST", body: {} });
      go("reels");
      notify(`Reel is ${pretty(submitted.publication)}.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  function mark(ok: boolean, known = true) {
    if (!chosen) return "wait";
    if (!known) return "fail";
    return ok ? "pass" : "fail";
  }
  const rules = [
    { title: "Format", standard: "MP4, MOV or WebM", detail: "Use MP4, MOV or WebM", state: mark(checks.formatOk) },
    { title: "Resolution", standard: "Saved with the video", detail: chosen && checks.read ? `${checks.width || "—"} × ${checks.height || "—"}` : "Size could not be read", state: mark(resolutionOk, checks.read) },
    { title: "Duration", standard: "3 to 90 seconds", detail: chosen && checks.read && Number.isFinite(checks.duration) ? reelClock(checks.duration) : "Length could not be read", state: mark(durationOk, checks.read && Number.isFinite(checks.duration)) },
    { title: "File size", standard: "Up to 100 MB", detail: chosen ? bytesLabel(fileSize) : "Size could not be read", state: mark(checks.sizeOk) },
  ];

  return <>
    <div className="page-head"><div>
      <h1 className="with-back"><button type="button" onClick={() => go("reels")} aria-label="Back to reels"><Icons.ArrowLeft size={22} /></button>{editingId ? "Edit reel" : "Upload reel"}</h1>
      <p>Same fields as the app: a video, one listing, and an optional caption. Saving here updates the reel the app shows.</p>
    </div></div>
    <input ref={fileRef} hidden type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; onFile(file); }} />
    <div className="upload-layout">
      <section className="card panel">
        <h2>Video upload</h2>
        <p className="lead">Upload the property video. MP4, MOV or WebM, 3 to 90 seconds, up to 100 MB.</p>
        {previewUrl ? <div className={`reel-stage${over ? " over" : ""}`} onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(event) => { event.preventDefault(); setOver(false); onFile(event.dataTransfer.files?.[0]); }}><div className="reel-preview">
          <video ref={videoRef} src={previewUrl} playsInline onEnded={() => setPlaying(false)} onClick={togglePlay} />
          <button type="button" className="play" onClick={togglePlay} aria-label={playing ? "Pause preview" : "Play preview"}>{playing ? <Icons.Pause size={20} fill="currentColor" /> : <Icons.Play size={20} fill="currentColor" />}</button>
          {Number.isFinite(checks.duration) && <span className="time">{reelClock(checks.duration)}</span>}
        </div></div> : <label className={`drop reel-drop${over ? " over" : ""}`} onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(event) => { event.preventDefault(); setOver(false); onFile(event.dataTransfer.files?.[0]); }}>
          <Icons.Clapperboard size={28} />
          <b>Drag and drop a video here or <span>choose file</span></b>
          <small>MP4, MOV or WebM · 3 to 90 seconds · Up to 100 MB</small>
          <input hidden type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; onFile(file); }} />
        </label>}
        {(uploading || videoUrl) && <div className="upload-ok"><div className="ok-top"><Icons.CircleCheck size={18} /><div><b>{uploading ? "Uploading video" : "Video uploaded successfully"}</b><small>{fileName}{!uploading && <button type="button" className="text-replace" onClick={() => fileRef.current?.click()}>Replace</button>}</small></div><em>{bytesLabel(fileSize)}</em></div><div className="bar-line"><span className="progress"><i style={{ width: `${Math.round((uploading ? progress : 1) * 100)}%` }} /></span><em>{Math.round((uploading ? progress : 1) * 100)}%</em></div></div>}
        {chosen && !videoUrl && !uploading && <div className="inline-actions"><button type="button" className="btn outline sm" onClick={() => fileRef.current?.click()}>Replace video</button></div>}
        <div className="req-row">{rules.map((rule) => <article key={rule.title}>{rule.state === "fail" ? <Icons.CircleX className="fail" size={16} /> : rule.title === "Format" ? <Icons.FileText className={rule.state} size={16} /> : <Icons.CircleCheck className={rule.state} size={16} />}<span><b>{rule.title}</b><small>{rule.state === "fail" ? rule.detail : rule.standard}</small></span></article>)}</div>
        <div className="note edit-note"><Icons.Video size={16} /><span><b>{editingId ? "Editing this reel" : "New reel"}</b>Changes to the video, listing and caption are saved on the same record the app uses.</span>{editingId && <button type="button" className="btn outline sm" onClick={() => api(`/api/reels/${editingId}`, { method: "DELETE" }).then(() => go("reels")).catch((error) => notify(error instanceof Error ? error.message : "Could not delete"))}>Delete reel</button>}</div>
      </section>
      <section className="card panel">
        <h2>Reel details</h2>
        <label><span>Caption</span><div className="caption-box"><textarea maxLength={300} value={caption} placeholder="Optional caption buyers will see. Up to 300 characters." onChange={(event) => setCaption(event.target.value)} /><span>{caption.length} / 300</span></div></label>
        <label><span>Link to property <span className="req-star">*</span></span>
          <div className="picker">
            <button type="button" className={property ? "choice" : "choice plain"} onClick={() => { setOpenProperties((open) => !open); setOpenAgents(false); }}>
              {property ? <Thumb url={property.coverUrl} /> : <Icons.House size={18} />}
              <span><b>{property ? property.title : "Choose a property"}</b><small>{property ? `${property.project?.name ? `${property.project.name} · ` : ""}${property.area}, ${property.city}` : "Required before approval"}</small>{property && <small>{property.beds} beds · {property.baths} baths · {Number(property.sizeSqft || 0).toLocaleString()} sq ft · {money(property.price, property.currency)}</small>}</span>
              <Icons.ChevronDown size={16} />
            </button>
            {openProperties && <div className="menu">{rows.length === 0 && <p className="muted">No properties to link yet.</p>}{rows.map((row: any) => <button type="button" className="choice" key={row.id} onClick={() => { setPropertyId(row.id); setCoverUrl(""); setOpenProperties(false); }}><Thumb url={row.coverUrl} /><span><b>{row.title}</b><small>{row.project?.name ? `${row.project.name} · ` : ""}{row.area}, {row.city}</small><small>{row.beds} beds · {row.baths} baths · {Number(row.sizeSqft || 0).toLocaleString()} sq ft · {money(row.price, row.currency)}</small></span></button>)}</div>}
          </div>
        </label>
        <div className="pair-fields">
          <label>Project (inherited)<div className="choice plain inherited"><Icons.Folder size={16} /><b>{property?.project?.name || (property ? "No project on this listing" : "Choose a property first")}</b><Icons.ChevronDown size={16} /></div></label>
          <label>Assigned agent
            <div className="picker">
              <button type="button" className="choice plain" onClick={() => { setOpenAgents((open) => !open); setOpenProperties(false); }}>
                {agent ? <Avatar name={agent.name} /> : <Icons.UserRound size={18} />}
                <span><b>{agent ? agent.name : "Choose an agent"}</b><small>{agent ? pretty(agent.role) : "Uses your account if left empty"}</small></span>
                <Icons.ChevronDown size={16} />
              </button>
              {openAgents && <div className="menu">{agentRows.map((row: any) => <button type="button" className="choice plain" key={row.id} onClick={() => { setAgentId(row.id); setOpenAgents(false); }}><Avatar name={row.name} /><span><b>{row.name}</b><small>{pretty(row.role)}</small></span></button>)}</div>}
            </div>
          </label>
        </div>
        <div className="panel-head"><h3>Cover image</h3><button type="button" className="linkish" disabled={!previewUrl || capturing || uploading} onClick={useFrame}><Icons.Crop size={15} />{capturing ? "Reading frame…" : "Use current frame"}</button></div>
        <p className="lead">Optional. The app uses the video itself; a cover is shown in this library.</p>
        {covers.length > 0 ? <div className="cover-row">{covers.map((cover) => <button type="button" key={cover.key} className={coverUrl === cover.url ? "on" : ""} style={{ backgroundImage: `url(${cover.url})` }} onClick={() => setCoverUrl(cover.url)} aria-label="Use this cover"><i><Icons.Check size={12} /></i></button>)}</div> : <p className="muted">{propertyId ? "This property has no photos yet. Use the current frame once the video preview is ready." : "Link a property to use its photos, or capture the current video frame."}</p>}
        <div className="upload-actions"><button type="button" className="btn outline" disabled={busy || uploading} onClick={() => save(false)}>{editingId ? "Save changes" : "Save draft"}</button><button type="button" className="btn gold" disabled={busy || uploading} onClick={() => save(true)}>{editingId ? "Save and publish" : "Submit for approval"} <Icons.ArrowRight size={16} /></button></div>
      </section>
    </div>
  </>;
}

function Projects({ go }: { go: Go }) {
  const state = useQuery("/api/projects?pageSize=12");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", city: "", area: "", description: "", units: "" });
  const [busy, setBusy] = useState(false);
  async function create() {
    if (requiredText(form.name, "Name") || requiredText(form.city, "City") || !(Number(form.units) > 0)) throw new Error("Name, city and a unit count above zero are required.");
    setBusy(true);
    try {
      const row = await api("/api/projects", { method: "POST", body: { ...form, units: Number(form.units), propertyTypes: 2 } });
      go("project", row.id);
    } finally { setBusy(false); }
  }
  return <><Head code="10 / 22" title="Projects" sub="Organise your properties into projects and control team access."><button className="btn gold" onClick={() => setOpen(true)}><Icons.Plus size={16} /> Create project</button></Head>
    {open && <section className="card panel stack"><Field label="Name" required><input value={form.name} placeholder="Lakeview Residences" onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field><Field label="City" required><input value={form.city} placeholder="Kuala Lumpur" onChange={(event) => setForm({ ...form, city: event.target.value })} /></Field><Field label="Area"><input value={form.area} placeholder="Desa ParkCity" onChange={(event) => setForm({ ...form, area: event.target.value })} /></Field><label>Description<textarea value={form.description} placeholder="What should the team know about this project?" onChange={(event) => setForm({ ...form, description: event.target.value })} /></label><Field label="Units" required><input value={form.units} inputMode="numeric" placeholder="24" onChange={(event) => setForm({ ...form, units: event.target.value })} /></Field><button className="btn gold" disabled={busy} onClick={() => create().catch((error) => alert(error.message))}>{busy ? "Saving…" : "Save project"}</button></section>}
    <Gate state={state}>{(data) => <><p className="muted">{data.data.length} projects</p><div className="project-grid">{data.data.map((row: any) => <article className="project card" key={row.id}><div className="project-img" style={{ backgroundImage: `url(${row.imageUrl || "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80"})` }}><Badge status="ACTIVE">{pretty(row.status || "Active")}</Badge></div><div><h2>{row.name}</h2><p><Icons.MapPin size={14} /> {row.area}, {row.city}</p><p>{row.description}</p><div className="project-meta"><b><Icons.House size={16} /> {row.listings} listings</b><b><Icons.Users size={16} /> {row.assignedAgents} agents</b></div><button className="btn gold" onClick={() => go("project", row.id)}>View project <Icons.ArrowRight size={16} /></button></div></article>)}</div></>}</Gate></>;
}
function ProjectDetail({ id, go }: { id: string; go: Go }) {
  const state = useQuery(id ? `/api/projects/${id}` : null);
  if (!id) return <PickFirst path="/api/projects?pageSize=1" go={(value) => go("project", value)} label="project" />;
  return <Gate state={state}>{(row) => {
    const live = row.properties.filter((property: any) => property.publication === "LIVE").length;
    return <>
      <div className="crumb"><button onClick={() => go("projects")}>Projects</button> · {row.name}</div>
      <section className="project-hero" style={{ backgroundImage: `url(${row.imageUrl || "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80"})` }}>
        <div><Badge status="ACTIVE">{pretty(row.status || "Active")}</Badge><h1>{row.name}</h1><p><Icons.MapPin size={16} /> {row.area}, {row.city} · {row.agency.name}</p></div>
      </section>
      <Metrics><Stat icon="Building2" title="Units" value={row.units ?? "—"} note="In this project" /><Stat icon="House" title="Listings" value={row.properties.length} note={`${live} live now`} tone="green" /><Stat icon="Users" title="Assigned agents" value={row.agents.length} note="With project access" tone="purple" /><Stat icon="CircleDollarSign" title="Listed value" value={sameCurrency(row.properties, (property) => Number(property.price || 0)) || "Mixed"} note="Sum of listing prices" tone="orange" /></Metrics>
      <div className="grid two">
        <section className="card panel"><h2>About this project</h2><p className="muted" style={{ marginTop: 0 }}>{row.description || "No description yet."}</p>
          <h2 style={{ marginTop: 20 }}>Properties</h2><Table columns={["Property", "Reference", "Price", "Status"]} rows={row.properties.map((property: any) => [<div className="who" key={property.id}><Thumb url={property.coverUrl} /><p><b>{property.title}</b><small>{property.agent?.name || "Unassigned"}</small></p></div>, property.reference, money(property.price, property.currency), <Badge key="s" status={property.status}>{pretty(property.status)}</Badge>])} onRow={(index) => go("property", row.properties[index].id)} /></section>
        <section className="card panel"><h2>Assigned agents</h2>{row.agents.map((agent: any) => <button key={agent.id} className="list-row compact" onClick={() => go("agent", agent.id)}><Avatar name={agent.name} /><span className="stack-name"><b>{agent.name}</b><small>{pretty(agent.role)} · {agent.email}</small></span><Icons.ChevronRight size={16} /></button>)}{!row.agents.length && <div className="empty"><span className="empty-ico"><Icons.Users size={22} /></span>No agents assigned yet.</div>}</section>
      </div>
    </>;
  }}</Gate>;
}

function People({ team, go, countryQuery, session, notify }: { team: boolean; go: Go; countryQuery: string; session: Session; notify: (s: string) => void }) {
  const list = useUrlList(["q", "status", "page"]);
  const page = Number(list.values.page || 1);
  const [showInvite, setShowInvite] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", password: "", phone: "", agencyId: session.user.agencyId || "", agencyRole: "AGENT" });
  const agencies = useAllRows(session.user.kind === "staff" && showInvite ? "/api/agencies" : null);
  const state = useQuery(list.ready ? `/api/agents?page=${page}&pageSize=10&q=${encodeURIComponent(list.values.q)}&status=${list.values.status}${countryQuery ? `&${countryQuery}` : ""}` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  const [picked, setPicked] = useState(0);
  const [busy, setBusy] = useState(false);
  const staff = session.user.kind === "staff";
  const owner = session.user.role === "OWNER";
  const canInvite = staff || owner || session.user.role === "MANAGER";
  const roleOptions = staff || owner ? ["AGENT", "MANAGER"] : ["AGENT"];
  const myAgency = useQuery(!staff && session.user.agencyId ? `/api/agencies/${session.user.agencyId}` : null);
  const seats = myAgency.data ? { used: Number(myAgency.data.agentCount || 0), total: Number(myAgency.data.agentAllowance || 0) } : null;
  const seatsFull = Boolean(seats && seats.total && seats.used >= seats.total);
  async function invite() {
    const problem = requiredText(form.fullName, "Name") || emailError(form.email) || (form.password.length < 8 ? "Password must be at least 8 characters." : "") || phoneError(form.phone) || (session.user.kind === "staff" && !form.agencyId ? "Choose an agency." : "");
    if (problem) { notify(problem); return; }
    setBusy(true);
    try {
      const row = await api("/api/agents/invite", { method: "POST", body: form });
      notify(`${row.fullName || form.fullName} was invited.`);
      setShowInvite(false);
      setForm({ fullName: "", email: "", password: "", phone: "", agencyId: session.user.agencyId || "", agencyRole: "AGENT" });
      state.reload();
      myAgency.reload();
    } catch (error) { notify(error instanceof Error ? error.message : "Could not invite"); }
    finally { setBusy(false); }
  }
  return <><Head code={team ? "12 / 22" : "04 / 24"} title={team ? "Team" : "Agents directory"} sub={team ? "People in your agency. Passwords are never shown." : "Individual agent accounts across all agencies. Access stays inside each agency membership."}>
    {seats && <span className={`badge ${seatsFull ? "red" : "slate"}`}>{seats.used} of {seats.total} seats used</span>}
    {canInvite && <button className="btn gold" disabled={seatsFull} title={seatsFull ? "All agent seats on this plan are used" : undefined} onClick={() => setShowInvite((open) => !open)}><Icons.UserPlus size={16} /> Invite agent</button>}
    {(staff || canInvite) && <button className="btn outline" onClick={() => downloadCsv("agents").catch((error) => notify(error.message))}><Icons.Download size={16} /> Export</button>}
  </Head>
    {!staff && !canInvite && <Note>Only the agency owner or a manager can add or change team members.</Note>}
    {showInvite && canInvite && <section className="card panel"><h2>Invite an agent</h2><div className="field-grid"><Field label="Full name" required><input value={form.fullName} placeholder="Amina Yusuf" onChange={(event) => setForm({ ...form, fullName: event.target.value })} /></Field><Field label="Email" required error={form.email && emailError(form.email) || ""}><input value={form.email} placeholder="name@agency.com" onChange={(event) => setForm({ ...form, email: event.target.value })} /></Field><Field label="Temporary password" required><input type="password" value={form.password} placeholder="At least 8 characters" onChange={(event) => setForm({ ...form, password: event.target.value })} /></Field><Field label="Phone" required error={form.phone && phoneError(form.phone) || ""}><input value={form.phone} placeholder="+60 12 345 6789" onChange={(event) => setForm({ ...form, phone: event.target.value })} /></Field>{session.user.kind === "staff" && <Field label="Agency" required><select value={form.agencyId} onChange={(event) => setForm({ ...form, agencyId: event.target.value })}><option value="">Choose an agency</option>{(agencies.data?.data || []).map((row: any) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></Field>}<Field label="Role" required><Select value={form.agencyRole} set={(agencyRole) => setForm({ ...form, agencyRole })} options={roleOptions} /></Field></div><button className="btn gold" disabled={busy} onClick={invite}>{busy ? "Sending…" : "Send invite"}</button><p className="muted">The agent receives an email link and can also sign in with this password.</p></section>}
    <div className="filters"><input aria-label="Search agents" value={list.values.q} placeholder="Search agent name or email" onChange={(event) => list.setValue("q", event.target.value)} /><Select value={list.values.status} set={(value) => list.setValue("status", value)} options={["", "ACTIVE", "INVITED", "RESTRICTED", "DEACTIVATED", "REVIEW"]} labels={["Account status", "Active", "Invited", "Restricted", "Deactivated", "Review"]} />{(list.values.q || list.values.status) && <button className="btn ghost sm" onClick={list.clear}>Clear filters</button>}</div>
    <Gate state={view}>{(data) => {
      const current = data.data[picked] || data.data[0];
      return <div className="split"><div><Table active={picked} empty="No agents match. Clear filters" columns={["Agent", "Agency", "Role", "Listings", "Status", "Last active", ""]} rows={data.data.map((row: any) => [<Who key={row.id} name={row.name} sub={row.email} />, row.agency?.name || "Independent", pretty(row.role), row.propertyCount, <Badge key="s" status={row.status}>{pretty(row.status)}</Badge>, day(row.lastActivityAt), <button key="v" className="btn outline sm" onClick={(event) => { event.stopPropagation(); go("agent", row.id); }}>View</button>])} onRow={setPicked} /><Pager data={data} page={page} setPage={(value) => list.setValue("page", String(value))} /></div>
        {current && <aside className="card rail"><Avatar name={current.name} /><h2>{current.name}</h2><p className="muted">{current.agency?.name || "Independent"} · {pretty(current.role)}</p><div className="kv"><span>Listings</span><b>{current.propertyCount}</b><span>Projects</span><b>{current.projectCount}</b><span>Status</span><b>{pretty(current.status)}</b><span>Last active</span><b>{when(current.lastActivityAt)}</b></div><button className="btn gold" onClick={() => go("agent", current.id)}>Open agent profile</button><Note>There is no individual agent invoice. Accounts sit inside the agency monthly plan.</Note></aside>}
      </div>;
    }}</Gate></>;
}
function AgentDetail({ id, go, notify, session }: { id: string; go: Go; notify: (s: string) => void; session: Session }) {
  const state = useQuery(id ? `/api/agents/${id}` : null);
  const [flags, setFlags] = useState<any>(null);
  const [target, setTarget] = useState("");
  const [reason, setReason] = useState("Agent left the agency.");
  useEffect(() => { if (state.data) setFlags(state.data); }, [state.data]);
  if (!id) return <PickFirst path="/api/agents?pageSize=1&status=ACTIVE" go={(value) => go("agent", value)} label="agent" />;
  // Mirrors the API rule: owners and managers run the team, nobody edits themselves, and only head office edits the owner.
  function manageable(row: any) {
    if (session.user.kind === "staff") return true;
    if (!["OWNER", "MANAGER"].includes(session.user.role) || row.id === session.user.id || row.role === "OWNER") return false;
    return row.role !== "MANAGER" || session.user.role === "OWNER";
  }
  async function save() {
    await api(`/api/agents/${id}`, { method: "PATCH", body: { canCreateListings: flags.canCreateListings, canUploadReels: flags.canUploadReels, canManageEnquiries: flags.canManageEnquiries, canViewProjects: flags.canViewProjects, canBookAppointments: flags.canBookAppointments, canViewReports: flags.canViewReports, publishRequiresApproval: flags.publishRequiresApproval } });
    notify("Permissions saved.");
    state.reload();
  }
  async function reassign() {
    try { await api(`/api/agents/${id}/reassign`, { method: "POST", body: { toAgentId: target, reason, deactivate: true } }); notify("Open work moved. The departing account is deactivated."); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not reassign"); }
  }
  const permissionCopy: Record<string, [string, string]> = {
    canCreateListings: ["Create and edit assigned listings", "Allow the agent to create and edit listings assigned to them."],
    canUploadReels: ["Upload reels", "Allow the agent to upload finished property reels."],
    canManageEnquiries: ["Manage assigned enquiries and appointments", "Allow the agent to handle enquiries and appointments for assigned work."],
    canViewProjects: ["View assigned projects", "The agent can open listings in projects they are assigned to, as well as their own."],
    canBookAppointments: ["Book and change appointments", "Allow the agent to confirm, reschedule and complete viewings."],
    canViewReports: ["See performance reports", "Allow views, watch time, likes, saves and confirmed viewings for their work."],
    publishRequiresApproval: ["Publish without approval", "When off, a manager must approve before content goes live."],
  };
  return <Gate state={state}>{(row) => <>
    <Head code={screenLabel(session.user.kind === "staff", "13", "05")} title={row.name} sub={`${pretty(row.role)} at ${row.agency.name} · ${row.email}`} crumb={<div className="crumb"><button onClick={() => go(session.user.kind === "staff" ? "agents" : "team")}>{session.user.kind === "staff" ? "Agents" : "Team"}</button><span aria-hidden="true">›</span>{row.name}</div>}><Badge status={row.status}>{pretty(row.status)}</Badge>{manageable(row) && <button className="btn gold" onClick={() => save().catch((error) => notify(error.message))}>Save permissions</button>}</Head>
    {!manageable(row) && <Note>{row.id === session.user.id ? "This is your account. The agency owner or head office can change your role and access." : "Only the agency owner or a manager can change this person's access."}</Note>}
    <div className="who" style={{ marginBottom: 14 }}><Avatar name={row.name} /><p><b>{row.name}</b><small>{row.agency.name} · {row.agency.country}</small></p></div>
    <Metrics><Stat icon="House" title="Available listings" value={row.properties.length} note="Assigned now" tone="green" /><Stat icon="MessageSquareText" title="Recent enquiries" value={row.enquiries.length} note={row.medianResponseMinutes ? `${row.medianResponseMinutes} min median response` : "No answered enquiries yet"} tone="pink" /><Stat icon="CalendarDays" title="Appointments" value={row.appointments.length} note="Latest records" tone="purple" /><Stat icon="Shield" title="Password" value="Hashed" note="Never returned by the API" /></Metrics>
    <div className="grid three"><section className="card panel"><h2>Basic information</h2><div className="kv"><span>Full name</span><b>{row.name}</b><span>Role</span><b>{pretty(row.role)}</b><span>Email</span><b>{row.email}</b><span>Status</span><b>{pretty(row.status)}</b><span>Agency</span><b>{row.agency.name}</b></div></section>
      <section className="card panel"><h2>Permissions</h2><p className="muted">Changes apply inside this agency only.</p>{flags && Object.keys(permissionCopy).map((key) => <button key={key} className="toggle-row" disabled={!manageable(row)} onClick={() => setFlags({ ...flags, [key]: !flags[key] })}><span>{permissionCopy[key][0]}<small>{permissionCopy[key][1]}</small></span><i className={flags[key] ? "on" : ""}><b /></i></button>)}<button className="btn outline" onClick={() => api(`/api/agents/${id}/availability`, { method: "PUT", body: { windows: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, startMin: 9 * 60, endMin: 17 * 60 })) } }).then(() => notify("Weekday availability set to 09:00–17:00.")).catch((error) => notify(error.message))}>Set weekday hours 09:00–17:00</button></section>
      <div><section className="card panel"><h2>Assigned projects</h2>{row.projects.map((project: any) => <button key={project.id} className="list-row" onClick={() => go("project", project.id)}><Thumb url={project.imageUrl} /><span className="stack-name"><b>{project.name}</b><small>{project.city}</small></span></button>)}{!row.projects.length && <div className="empty">No projects assigned.</div>}</section>{session.user.kind === "staff" && session.user.role !== "MAINTENANCE" && <AgencyLink row={row} notify={notify} onSaved={state.reload} />}{manageable(row) && <MemberAccount row={row} session={session} notify={notify} onSaved={state.reload} />}{manageable(row) && row.status !== "DEACTIVATED" && <ReassignBox colleagues={row.colleagues || []} self={row.id} target={target} setTarget={setTarget} reason={reason} setReason={setReason} onSave={reassign} />}</div></div>
    <Table columns={["Property", "Reference", "Publication", "Status"]} rows={row.properties.map((property: any) => [<div className="who" key={property.id}><Thumb url={property.coverUrl} /><b>{property.title}</b></div>, property.reference, <Badge key="p" status={property.publication}>{pretty(property.publication)}</Badge>, <Badge key="s" status={property.status}>{pretty(property.status)}</Badge>])} onRow={(index) => go("property", row.properties[index].id)} />
  </>}</Gate>;
}
function AgencyLink({ row, notify, onSaved }: { row: any; notify: Notify; onSaved: () => void }) {
  const linked = Boolean(row.agency?.id);
  const agencies = useAllRows(linked ? null : "/api/agencies");
  const [agencyId, setAgencyId] = useState(row.agency?.id || "");
  const [agencyRole, setAgencyRole] = useState(row.role === "OWNER" || row.role === "MANAGER" ? row.role : "AGENT");
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setAgencyId(row.agency?.id || ""); setAgencyRole(row.role === "OWNER" || row.role === "MANAGER" ? row.role : "AGENT"); }, [row.id, row.agency?.id, row.role]);
  const options = linked ? [{ id: row.agency.id, name: row.agency.name }] : (agencies.data?.data || []).filter((item: any) => item.status !== "DEACTIVATED");
  const agencyName = options.find((item: any) => item.id === agencyId)?.name || "this agency";
  async function save() {
    setBusy(true);
    try { await api(`/api/agents/${row.id}/agency`, { method: "POST", body: { agencyId, agencyRole, reason } }); notify(`${row.name} is now ${pretty(agencyRole).toLowerCase()} of ${agencyName}.`); setConfirm(false); setReason(""); onSaved(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not change the agency"); }
    finally { setBusy(false); }
  }
  return <section className="card panel stack"><h2>Agency membership</h2>
    <p className="muted">{linked ? `${row.name} belongs to ${row.agency.name}. Change their role, for example to make them the owner.` : `${row.name} is an independent agent. Add them to an agency so its owner can manage them. Their listings and leads move with them.`}</p>
    <div className="field-grid member-grid">
      <Field label="Agency" required><select value={agencyId} disabled={linked} onChange={(event) => setAgencyId(event.target.value)}><option value="">Choose an agency</option>{options.map((item: any) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
      <Field label="Role" required><Select value={agencyRole} set={setAgencyRole} options={["OWNER", "MANAGER", "AGENT"]} /></Field>
    </div>
    <button className="btn gold" disabled={busy || !agencyId || (linked && agencyRole === row.role)} onClick={() => setConfirm(true)}>{linked ? "Change role" : "Add to agency"}</button>
    {confirm && <ConfirmDialog title={`Make ${row.name} ${pretty(agencyRole).toLowerCase()} of ${agencyName}?`} body={agencyRole === "OWNER" ? "The owner sees and manages everything in this agency, including its team and billing." : "They will appear in this agency's team."} reason={reason} onReason={setReason} busy={busy} confirmLabel="Confirm" onCancel={() => setConfirm(false)} onConfirm={save} />}
  </section>;
}

function MemberAccount({ row, session, notify, onSaved }: { row: any; session: Session; notify: Notify; onSaved: () => void }) {
  const start = { fullName: row.name || "", phone: row.phone || "", agencyRole: row.role === "MANAGER" ? "MANAGER" : "AGENT", password: "" };
  const [form, setForm] = useState(start);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<"" | "ACTIVE" | "RESTRICTED" | "DEACTIVATED">("");
  const [reason, setReason] = useState("");
  useEffect(() => { setForm(start); setErrors({}); }, [row.id, row.name, row.phone, row.role]);
  const canSetRole = session.user.kind === "staff" || session.user.role === "OWNER";
  async function patch(body: Record<string, unknown>, done: string) {
    setBusy(true);
    try { await api(`/api/agents/${row.id}`, { method: "PATCH", body }); notify(done); onSaved(); return true; }
    catch (error) { notify(error instanceof Error ? error.message : "Could not save"); return false; }
    finally { setBusy(false); }
  }
  async function saveDetails() {
    const next = { fullName: requiredText(form.fullName, "Name"), phone: form.phone.trim() ? phoneError(form.phone) : "", password: form.password && form.password.length < 8 ? "Password must be at least 8 characters." : "" };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    const body: Record<string, unknown> = { fullName: form.fullName.trim() };
    if (form.phone.trim()) body.phone = form.phone.trim();
    if (canSetRole && form.agencyRole !== row.role) body.agencyRole = form.agencyRole;
    if (form.password) body.password = form.password;
    if (await patch(body, form.password ? "Details saved and password reset. Share the new password privately." : "Details saved.")) setForm((current) => ({ ...current, password: "" }));
  }
  async function setStatus() {
    if (!pending) return;
    if (await patch({ accountStatus: pending, reason }, pending === "DEACTIVATED" ? `${row.name} can no longer sign in.` : pending === "RESTRICTED" ? `${row.name} is restricted.` : `${row.name} is active again.`)) { setPending(""); setReason(""); }
  }
  const copy = { ACTIVE: ["Reactivate", "They can sign in again and use one agent seat."], RESTRICTED: ["Restrict", "They can sign in but cannot publish or take new work."], DEACTIVATED: ["Deactivate", "They can no longer sign in. Their listings stay with the agency. Use the box below to move open work first."] } as const;
  return <section className="card panel stack"><h2>Account</h2>
    <div className="field-grid member-grid">
      <Field label="Full name" required error={errors.fullName}><input value={form.fullName} onChange={(event) => setForm({ ...form, fullName: event.target.value })} /></Field>
      <Field label="Phone" error={errors.phone}><input value={form.phone} placeholder="+60 12 345 6789" onChange={(event) => setForm({ ...form, phone: event.target.value })} /></Field>
      {canSetRole && <Field label="Role" required><Select value={form.agencyRole} set={(agencyRole) => setForm({ ...form, agencyRole })} options={["AGENT", "MANAGER"]} /></Field>}
      <Field label="New password" error={errors.password}><input type="password" value={form.password} placeholder="Leave blank to keep" autoComplete="new-password" onChange={(event) => setForm({ ...form, password: event.target.value })} /></Field>
    </div>
    <button className="btn gold" disabled={busy} onClick={saveDetails}>{busy ? "Saving…" : "Save details"}</button>
    <div className="inline-actions">{row.status === "DEACTIVATED" || row.status === "RESTRICTED" ? <button className="btn outline" disabled={busy} onClick={() => setPending("ACTIVE")}>Reactivate</button> : <button className="btn outline" disabled={busy} onClick={() => setPending("RESTRICTED")}>Restrict</button>}{row.status !== "DEACTIVATED" && <button className="btn danger" disabled={busy} onClick={() => setPending("DEACTIVATED")}>Deactivate</button>}</div>
    {pending && <ConfirmDialog title={`${copy[pending][0]} ${row.name}?`} body={copy[pending][1]} reason={reason} onReason={setReason} danger={pending !== "ACTIVE"} busy={busy} confirmLabel={copy[pending][0]} onCancel={() => { setPending(""); setReason(""); }} onConfirm={setStatus} />}
  </section>;
}

function ReassignBox({ colleagues, self, target, setTarget, reason, setReason, onSave }: { colleagues: any[]; self: string; target: string; setTarget: (v: string) => void; reason: string; setReason: (v: string) => void; onSave: () => void }) {
  const options = colleagues.filter((row) => row.id !== self && row.status === "ACTIVE");
  return <section className="card panel stack"><h2>When this agent leaves</h2><p>Open listings, enquiries, future appointments and projects move to another person in the same agency.</p><select value={target} onChange={(event) => setTarget(event.target.value)}><option value="">Choose a colleague</option>{options.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select>{!options.length && <p className="muted">No other active colleague is in this agency.</p>}<textarea value={reason} onChange={(event) => setReason(event.target.value)} /><button className="btn outline" onClick={onSave}>Reassign and deactivate</button></section>;
}

function medianOf(values: Array<number | null | undefined>) {
  const nums = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value)).sort((a, b) => a - b);
  if (!nums.length) return null;
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 ? nums[mid] : Math.round((nums[mid - 1] + nums[mid]) / 2);
}
function clock(seconds?: number | null) {
  if (seconds == null || Number.isNaN(Number(seconds))) return "—";
  const total = Math.max(0, Math.round(Number(seconds)));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  if (minutes >= 60) return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  return minutes ? `${minutes}m ${rest}s` : `${rest}s`;
}
function sameCurrency(rows: any[], amount: (row: any) => number) {
  const codes = [...new Set(rows.map((row) => row.currency).filter(Boolean))];
  if (codes.length !== 1) return null;
  return money(rows.reduce((sum, row) => sum + amount(row), 0), codes[0]);
}

function Enquiries({ countryQuery, session, go }: { countryQuery: string; session: Session; go: Go }) {
  const staff = session.user.kind === "staff";
  const list = useUrlList(["status", "channel", "unassigned", "page"]);
  const page = Number(list.values.page || 1);
  const [picked, setPicked] = useState(0);
  const state = useQuery(list.ready ? `/api/enquiries?page=${page}&pageSize=8&status=${list.values.status}&channel=${list.values.channel}&unassigned=${list.values.unassigned}${countryQuery ? `&${countryQuery}` : ""}` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  async function update(id: string, body: unknown) { await api(`/api/enquiries/${id}`, { method: "PATCH", body }); state.reload(); }
  return <><Head code={screenLabel(staff, "14", "14")} title={staff ? "Enquiries and connections" : "Enquiries"} sub={staff ? "Monitor leads, agency responses and follow-up. Contact taps, requests and conversations are separate. Private message text is not stored." : "Leads for your agency. Private message text is not stored."} />
    <Gate state={view}>{(data) => {
      const rows = data.data || [];
      const current = rows[picked] || rows[0];
      const summary = data.summary || {};
      const answered = summary.answered ?? rows.filter((row: any) => row.status === "ANSWERED").length;
      const waiting = summary.waiting ?? rows.filter((row: any) => row.responseMinutes == null).length;
      const unassignedCount = summary.unassigned ?? rows.filter((row: any) => !row.agent).length;
      const med = summary.medianResponseMinutes ?? medianOf(rows.map((row: any) => row.responseMinutes));
      const filtered = Boolean(list.values.status || list.values.channel || list.values.unassigned);
      if (!data.total && !filtered) return staff
        ? <EmptyState icon="MessageSquareText" title="No enquiries yet" text="Enquiries appear here when users contact an agency from a listing in the app." />
        : <EmptyState icon="MessageSquareText" title="No enquiries yet" text="Share a listing to get leads. Messages, call requests and contact taps from the app appear here." action={<button className="btn gold" onClick={() => go("properties")}>Go to your listings</button>} />;
      return <>
        <Metrics cols={5}><Stat icon="MessageSquareText" title="Enquiries" value={data.total} note="Matching these filters" /><Stat icon="Users" title="Answered" value={answered} note="Matching these filters" tone="purple" /><Stat icon="Clock" title="Median first response" value={med == null ? "—" : `${med} min`} note="Matching these filters" tone="orange" /><Stat icon="TriangleAlert" title="Waiting" value={waiting} note="No response time yet" tone="red" /><Stat icon="UserRound" title="Unassigned" value={unassignedCount} note="Matching these filters" /></Metrics>
        <Note>Contact taps, call requests and conversations are separate measures. A call-button tap does not confirm a completed call. Conversation content stays private.</Note>
        <div className="filters"><Select value={list.values.status} set={(value) => list.setValue("status", value)} options={["", "NEW", "ASSIGNED", "ANSWERED", "UNANSWERED", "CLOSED"]} labels={["All statuses", "New", "Assigned", "Answered", "Unanswered", "Closed"]} /><Select value={list.values.channel} set={(value) => list.setValue("channel", value)} options={["", "IN_APP", "CALL_REQUEST", "CONTACT_TAP", "CONVERSATION"]} labels={["All sources", "PlaceIn message", "Call request", "Contact tap", "Conversation"]} /><Select value={list.values.unassigned} set={(value) => list.setValue("unassigned", value)} options={["", "true"]} labels={["All assignments", "Unassigned only"]} />{(list.values.status || list.values.channel || list.values.unassigned) && <button className="btn ghost sm" onClick={list.clear}>Clear filters</button>}</div>
        <div className="split"><div>
          <Table active={picked} columns={["User", "Property", "Agency / agent", "Channel", "Response", "Status"]} rows={rows.map((row: any) => [<Who key={row.id} name={row.customer?.name} sub={row.summary} />, <span key="p" className="stack-name"><b>{row.property?.title || "—"}</b><small>{row.property?.reference}</small></span>, <span key="a" className="stack-name"><b>{row.agency?.name || "—"}</b><small>{row.agent?.name || "Unassigned"}</small></span>, pretty(row.channel), row.responseMinutes == null ? "Waiting" : `${row.responseMinutes} min`, <Badge key="s" status={row.status}>{pretty(row.status)}</Badge>])} onRow={setPicked} />
          <Pager data={data} page={page} setPage={(value) => list.setValue("page", String(value))} />
        </div>
          <aside className="card rail">{current ? <>
            <div className="panel-head"><Avatar name={current.customer?.name} /><div><h2>{current.customer?.name}</h2><p className="muted">{current.customer?.countryName || "Free user"}</p></div><Badge status={current.status}>{pretty(current.status)}</Badge></div>
            <div className="kv"><span>Property</span><b>{current.property?.title || "—"}</b><span>Reference</span><b>{current.property?.reference || "—"}</b><span>Agency</span><b>{current.agency?.name || "—"}</b><span>Agent</span><b>{current.agent?.name || "Unassigned"}</b><span>Channel</span><b>{pretty(current.channel)}</b><span>Created</span><b>{when(current.createdAt)}</b><span>First response</span><b>{current.responseMinutes == null ? "Waiting" : `${current.responseMinutes} min`}</b></div>
            <Note>{current.privateMessage || "Private message text is not stored."}</Note>
            <div className="stack">{current.property?.id && <button className="btn outline" onClick={() => go("property", current.property.id)}>View property</button>}{staff && current.agency?.id && <button className="btn outline" onClick={() => go("agency", current.agency.id)}>View agency</button>}{staff && current.customer?.id && <button className="btn outline" onClick={() => go("user", current.customer.id)}>View user</button>}<button className="btn gold" onClick={() => update(current.id, { status: "ANSWERED" }).catch((error) => alert(error.message))}>Mark answered</button></div>
          </> : <div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><small>No enquiry matches these filters.</small></div>}</aside></div>
        <div className="follow"><section className="card panel"><h3>Waiting</h3><strong>{waiting}</strong><p className="muted">No first response recorded yet.</p></section><section className="card panel"><h3>Unassigned</h3><strong>{unassignedCount}</strong><p className="muted">Leads with no agent.</p></section><section className="card panel"><h3>Answered</h3><strong>{answered}</strong><p className="muted">Marked answered.</p></section></div>
      </>;
    }}</Gate></>;
}
function Appointments({ notify, session, go }: { notify: (s: string) => void; session: Session; go: Go }) {
  const staff = session.user.kind === "staff";
  const list = useUrlList(["page"]);
  const page = Number(list.values.page || 1);
  const state = useQuery(list.ready ? `/api/appointments?page=${page}&pageSize=10` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  const users = useAllRows("/api/users");
  const properties = useAllRows("/api/properties");
  const [form, setForm] = useState({ kind: "VIEWING", freeUserId: "", propertyId: "", startsAt: "", timezone: "Asia/Kuala_Lumpur" });
  const [showForm, setShowForm] = useState(false);
  const [picked, setPicked] = useState(0);
  const [mode, setMode] = useState(staff ? "list" : "week");
  async function create() {
    try { await api("/api/appointments", { method: "POST", body: { ...form, status: "CONFIRMED" } }); notify("Appointment booked. A clash within the same hour is rejected."); setShowForm(false); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not book"); }
  }
  async function setStatus(id: string, status: string, startsAt?: string) {
    try { await api(`/api/appointments/${id}`, { method: "PATCH", body: { status, startsAt: startsAt || undefined, reason: startsAt ? "Rescheduled" : `Marked ${status}` } }); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not update"); }
  }
  return <><Head code={screenLabel(staff, "20", "15")} title={staff ? "Appointments overview" : "Appointments"} sub="Viewings, video calls and office visits. Times keep the property timezone. Confirmed bookings cannot overlap the same agent."><button className="btn gold" onClick={() => setShowForm((open) => !open)}><Icons.Plus size={16} /> New appointment</button></Head>
    {showForm && <section className="card panel stack"><h2>New appointment</h2><div className="filters"><Select value={form.kind} set={(kind) => setForm({ ...form, kind })} options={["VIEWING", "VIDEO_CALL", "OFFICE"]} /><select value={form.freeUserId} onChange={(event) => setForm({ ...form, freeUserId: event.target.value })}><option value="">Customer</option>{(users.data?.data || []).map((row: any) => <option key={row.id} value={row.id}>{row.name}</option>)}</select><select value={form.propertyId} onChange={(event) => setForm({ ...form, propertyId: event.target.value })}><option value="">Property</option>{(properties.data?.data || []).map((row: any) => <option key={row.id} value={row.id}>{row.title}</option>)}</select><input type="datetime-local" value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} /><button className="btn gold" onClick={create}>Book</button></div><p>The appointment is attached to the property’s agency. Two confirmed bookings for the same agent inside one hour are rejected.</p></section>}
    <Gate state={view}>{(data) => {
      const rows = data.data || [];
      const current = rows[picked] || rows[0];
      const count = (status: string) => rows.filter((row: any) => row.status === status).length;
      const anchor = rows[0] ? new Date(rows[0].startsAt) : new Date();
      const start = new Date(anchor);
      const offset = (start.getDay() + 6) % 7;
      start.setDate(start.getDate() - offset);
      start.setHours(0, 0, 0, 0);
      const days = Array.from({ length: 7 }, (_, index) => { const date = new Date(start); date.setDate(start.getDate() + index); return date; });
      const onDay = (date: Date) => rows.filter((row: any) => new Date(row.startsAt).toDateString() === date.toDateString());
      return <>
        <Metrics cols={5}><Stat icon="CalendarDays" title="Requested" value={count("REQUESTED")} note="Loaded bookings" /><Stat icon="CircleCheck" title="Confirmed" value={count("CONFIRMED")} note="Loaded bookings" tone="green" /><Stat icon="CalendarCheck" title="Completed" value={count("COMPLETED")} note="A viewing is not a purchase" tone="purple" /><Stat icon="CircleX" title="Cancelled" value={count("CANCELLED")} note="Loaded bookings" tone="red" /><Stat icon="TriangleAlert" title="No-shows" value={count("NO_SHOW")} note="Loaded bookings" tone="orange" /></Metrics>
        <div className="filters"><span className="muted">Times use each booking’s own timezone.</span><button className={`btn sm ${mode === "list" ? "gold" : "outline"}`} onClick={() => setMode("list")}>List</button><button className={`btn sm ${mode === "week" ? "gold" : "outline"}`} onClick={() => setMode("week")}>Week</button></div>
        <div className="split"><div>
          {mode === "week" ? <div className="cal"><b /><b>Mon</b><b>Tue</b><b>Wed</b><b>Thu</b><b>Fri</b><b>Sat</b><b>Sun</b><span>Week of {day(start.toISOString())}</span>{days.map((date) => <span className="slot" key={date.toISOString()}>{date.getDate()}{onDay(date).map((row: any) => { const index = rows.indexOf(row); return <button key={row.id} className={`event ${tone(row.status)}`} onClick={() => setPicked(index)}>{new Date(row.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} {row.customer?.name}</button>; })}{!onDay(date).length && <em> </em>}</span>)}</div> : <Table active={picked} columns={["When", "Property", "Agency / agent", "Customer", "Type", "Status"]} rows={rows.map((row: any) => [when(row.startsAt), row.property?.title || "—", <span key="a" className="stack-name"><b>{row.agency?.name || "—"}</b><small>{row.agent?.name || "Unassigned"}</small></span>, row.customer?.name, pretty(row.kind), <Badge key="s" status={row.status}>{pretty(row.status)}</Badge>])} onRow={setPicked} />}
          <Pager data={data} page={page} setPage={(next) => list.setValue("page", String(next))} />
        </div>
          <aside className="card rail">{current ? <>
            <div className="panel-head"><div><h2>{current.property?.title || "Appointment"}</h2><p className="muted">{pretty(current.kind)} · {current.timezone}</p></div><Badge status={current.status}>{pretty(current.status)}</Badge></div>
            <div className="kv"><span>When</span><b>{when(current.startsAt)}</b><span>Timezone</span><b>{current.timezone}</b><span>Customer</span><b>{current.customer?.name}</b><span>Agency</span><b>{current.agency?.name || "—"}</b><span>Agent</span><b>{current.agent?.name || "—"}</b></div>
            <div className="inline-actions"><button className="btn gold" onClick={() => setStatus(current.id, "CONFIRMED")}>Confirm</button><input type="datetime-local" id="reschedule-at" /><button className="btn outline" onClick={() => { const input = document.getElementById("reschedule-at") as HTMLInputElement | null; setStatus(current.id, "REQUESTED", input?.value); }}>Save new time</button><button className="btn danger" onClick={() => { if (window.confirm("Decline this appointment?")) setStatus(current.id, "CANCELLED"); }}>Decline</button></div>
            <div className="stack" style={{ marginTop: 10 }}>{current.property?.id && <button className="btn outline" onClick={() => go("property", current.property.id)}>View property</button>}{staff && current.agency?.id && <button className="btn outline" onClick={() => go("agency", current.agency.id)}>View agency</button>}{staff && current.customer?.id && <button className="btn outline" onClick={() => go("user", current.customer.id)}>View user</button>}</div>
            <p className="muted">A completed viewing does not confirm a property purchase.</p>
          </> : <div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><small>No appointments yet.</small></div>}</aside></div>
      </>;
    }}</Gate></>;
}
function Offers({ notify, go, session }: { notify: (s: string) => void; go: Go; session: Session }) {
  const staff = session.user.kind === "staff";
  const list = useUrlList(["page"]);
  const page = Number(list.values.page || 1);
  const state = useQuery(list.ready ? `/api/offers?page=${page}&pageSize=10` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  const [picked, setPicked] = useState(0);
  async function setStatus(id: string, status: string) {
    if ((status === "DECLINED" || status === "WITHDRAWN") && !window.confirm(`Mark this offer ${pretty(status).toLowerCase()}?`)) return;
    const result = await api(`/api/offers/${id}`, { method: "PATCH", body: { status, reason: `Marked ${status}` } });
    notify(result.note || "Offer updated.");
    state.reload();
  }
  return <><Head code={staff ? "13 / 24" : undefined} title={staff ? "Buyer activity and offers" : "Offers"} sub={staff ? "Track property-seeker actions and agency responses. An accepted offer does not mark the property sold." : "Offers buyers made on your listings. Accepting an offer does not mark the property sold."} />
    <Gate state={view}>{(data) => {
      const rows = data.data || [];
      if (!data.total) return <EmptyState icon="CircleDollarSign" title="No offers yet" text={staff ? "Offers appear here when buyers make one on a listing in the app." : "When a buyer makes an offer on one of your listings in the app, it appears here for you to acknowledge, accept or decline."} />;
      const current = rows[picked] || rows[0];
      const summary = data.summary || {};
      const count = (status: string) => rows.filter((row: any) => row.status === status).length;
      const submitted = summary.submitted ?? count("SUBMITTED");
      const acknowledged = summary.acknowledged ?? count("ACKNOWLEDGED");
      const accepted = summary.accepted ?? count("ACCEPTED");
      const closed = (summary.declined ?? count("DECLINED")) + (summary.withdrawn ?? count("WITHDRAWN"));
      const acceptedListed = summary.acceptedStillListed ?? rows.filter((row: any) => row.status === "ACCEPTED" && row.property?.status !== "SOLD").length;
      const full = Boolean(data.summary);
      return <>
        <Metrics><Stat icon="FileText" title="Offers" value={data.total} note="All offers" /><Stat icon="Clock" title="Submitted" value={submitted} note={full ? "All offers" : "Loaded records"} tone="orange" /><Stat icon="CircleCheck" title="Acknowledged" value={acknowledged} note={full ? "All offers" : "Loaded records"} tone="green" /><Stat icon="BadgeCheck" title="Accepted" value={accepted} note="Does not mark the home sold" tone="purple" /></Metrics>
        <Note>{current?.rule || "Accepting an offer does not mark the property sold. PlaceIn does not complete the purchase."}</Note>
        <div className="split"><div><Table active={picked} columns={["User", "Property", "Amount", "Property status", "Offer"]} rows={rows.map((row: any) => [<Who key={row.id} name={row.user?.name} />, <span key="p" className="stack-name"><b>{row.property?.title}</b><small>{row.property?.reference}</small></span>, money(row.amount, row.currency), <Badge key="ps" status={row.property?.status}>{pretty(row.property?.status)}</Badge>, <Badge key="os" status={row.status}>{pretty(row.status)}</Badge>])} onRow={setPicked} /><Pager data={data} page={page} setPage={(next) => list.setValue("page", String(next))} /></div>
          <aside className="card rail">{current ? <>
            <div className="panel-head"><Avatar name={current.user?.name} /><div><h2>{current.user?.name}</h2><p className="muted">Free account</p></div><Badge status={current.status}>{pretty(current.status)}</Badge></div>
            <div className="kv"><span>Property</span><b>{current.property?.title}</b><span>Reference</span><b>{current.property?.reference || "—"}</b><span>Offer</span><b>{money(current.amount, current.currency)}</b><span>Property status</span><b>{pretty(current.property?.status)}</b><span>Submitted</span><b>{when(current.createdAt)}</b></div>
            <label>Offer status<select value={current.status} onChange={(event) => setStatus(current.id, event.target.value).catch((error) => notify(error.message))}>{["SUBMITTED", "ACKNOWLEDGED", "ACCEPTED", "DECLINED", "WITHDRAWN"].map((status) => <option key={status} value={status}>{pretty(status)}</option>)}</select></label>
            <div className="stack" style={{ marginTop: 10 }}><button className="btn outline" onClick={() => go("user", current.user.id)}>View user</button><button className="btn outline" onClick={() => go("property", current.property.id)}>View property</button></div>
            <Note>No completed purchase is recorded here. An accepted offer is not a sold property.</Note>
          </> : <div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><small>No offers yet.</small></div>}</aside></div>
        <div className="follow"><section className="card panel"><h3>Awaiting response</h3><strong>{submitted}</strong><p className="muted">Offers still marked submitted.</p></section><section className="card panel"><h3>Declined or withdrawn</h3><strong>{closed}</strong><p className="muted">Closed without acceptance.</p></section><section className="card panel"><h3>Accepted, still listed</h3><strong>{acceptedListed}</strong><p className="muted">Acceptance does not change the listing to sold.</p></section></div>
      </>;
    }}</Gate></>;
}
function Outcomes({ notify, go, session }: { notify: (s: string) => void; go: Go; session: Session }) {
  const staff = session.user.kind === "staff";
  const canCorrect = staff || ["OWNER", "MANAGER"].includes(session.user.role);
  const list = useUrlList(["page"]);
  const page = Number(list.values.page || 1);
  const state = useQuery(list.ready ? `/api/outcomes?page=${page}&pageSize=10` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  const [reason, setReason] = useState("");
  const [picked, setPicked] = useState(0);
  const [nextOutcome, setNextOutcome] = useState("WITHDRAWN");
  async function correct(id: string) {
    if (reason.trim().length < 3) { notify("A reason is required."); return; }
    if (!window.confirm("Save this outcome correction?")) return;
    await api(`/api/outcomes/${id}/correct`, { method: "POST", body: { outcome: nextOutcome, reason } });
    notify("Correction stored. The previous outcome is kept.");
    state.reload();
  }
  return <><Head code={staff ? "08 / 24" : undefined} title={staff ? "Reported property outcomes" : "Outcomes"} sub={staff ? "Outcomes are reported by agencies. Property transactions happen outside PlaceIn. These are not commission records." : "Sold, let and withdrawn results reported for your listings. Transactions happen outside PlaceIn."} />
    <Gate state={view}>{(data) => {
      const rows = data.data || [];
      if (!data.total) return <EmptyState icon="Flag" title="No outcomes reported yet" text={staff ? "Outcomes appear here when an agency marks a listing sold, let or withdrawn." : "When you mark a listing sold, let or withdrawn, the result is recorded here."} action={staff ? undefined : <button className="btn gold" onClick={() => go("properties")}>Go to your listings</button>} />;
      const current = rows[picked] || rows[0];
      return <><Metrics><Stat icon="House" title="Sold" value={data.summary.sold} note="Agency reported" /><Stat icon="KeyRound" title="Let" value={data.summary.let} note="Agency reported" tone="purple" /><Stat icon="Ban" title="Withdrawn" value={data.summary.withdrawn} note="Agency reported" tone="orange" /><Stat icon="Clock" title="Median days" value={data.summary.medianDaysAdvertised || "—"} note="All matching reports" /></Metrics>
        <Note>{data.notice}</Note>
        <div className="split"><div><Table active={picked} columns={["Property", "Agency", "Outcome", "Days advertised", "PlaceIn lead"]} rows={rows.map((row: any) => [<span key={row.id} className="stack-name"><b>{row.property.title}</b><small>{row.property.reference}</small></span>, row.agency.name, <Badge key="o" status={row.outcome}>{pretty(row.outcome)}</Badge>, row.advertisedDays, row.leadAttributedToPlaceIn == null ? "Unknown" : row.leadAttributedToPlaceIn ? "Yes" : "No"])} onRow={setPicked} /><Pager data={data} page={page} setPage={(next) => list.setValue("page", String(next))} /></div>
          <aside className="card rail">{current ? <>
            <div className="panel-head"><div><h2>{current.property.title}</h2><p className="muted">{current.property.reference} · {current.agency.name}</p></div><Badge status={current.outcome}>{pretty(current.outcome)}</Badge></div>
            <div className="kv"><span>Reported</span><b>{day(current.statusDate)}</b><span>Days advertised</span><b>{current.advertisedDays}</b><span>PlaceIn lead</span><b>{current.leadAttributedToPlaceIn == null ? "Unknown" : current.leadAttributedToPlaceIn ? "Yes" : "No"}</b><span>Previous</span><b>{current.correctedFrom || "—"}</b></div>
            <p>{current.note || "No note on this report."}</p>
            <div className="stack">{canCorrect && <><Select value={nextOutcome} set={setNextOutcome} options={["SOLD", "LET", "WITHDRAWN"]} /><Field label="Reason" required><textarea value={reason} maxLength={500} placeholder="Why this outcome is being corrected" onChange={(event) => setReason(event.target.value)} /></Field><button className="btn gold" disabled={reason.trim().length < 3} onClick={() => correct(current.id).catch((error) => notify(error.message))}>Save correction</button></>}<button className="btn outline" onClick={() => go("property", current.property.id)}>View property</button></div>
          </> : <div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><small>No reported outcomes yet.</small></div>}</aside></div>
      </>;
    }}</Gate></>;
}

function Moderation({ notify, session, go }: { notify: (s: string) => void; session: Session; go: Go }) {
  const staff = session.user.kind === "staff";
  const list = useUrlList(["queue", "page"]);
  const queue = list.values.queue;
  const page = Number(list.values.page || 1);
  const state = useQuery(list.ready ? `/api/moderation?page=${page}&pageSize=20&decision=PENDING&queue=${queue}` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  const [reason, setReason] = useState("");
  const [current, setCurrent] = useState<any>(null);
  const [pending, setPending] = useState("");
  const [busy, setBusy] = useState(false);
  async function decide(id: string, decision: string) {
    if (reason.trim().length < 3) { notify("Add a decision note before continuing."); return; }
    setBusy(true);
    try { await api(`/api/moderation/${id}/decide`, { method: "POST", body: { decision, reason } }); notify(`${pretty(decision)} recorded.`); setCurrent(null); setPending(""); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Decision failed"); }
    finally { setBusy(false); }
  }
  const queueCount = (name: string) => state.data?.queues?.find((row: any) => row.queue === name)?.count ?? 0;
  const blocked = current?.queue === "QUALITY_FAILURE";
  const canDecide = staff || session.user.role === "OWNER" || session.user.role === "MANAGER";
  const tabs = staff
    ? [["", "All"], ["AGENCY_VERIFICATION", "Agencies"], ["CONTENT_REVIEW", "Listings"], ["QUALITY_FAILURE", "Missing photos"], ["USER_REPORT", "Reports"], ["APPEAL", "Appeals"]]
    : [["", "All"], ["CONTENT_REVIEW", "Listings"], ["QUALITY_FAILURE", "Missing photos"]];
  return <>    <Head code={screenLabel(staff, "15", "10")} title={staff ? "Approvals and moderation" : "Approval queue"} sub={staff ? "Review listings waiting to go live, agency applications and reports. A listing with no photos cannot be approved." : "Listings from your agency that are waiting to go live. A listing with no photos cannot be approved."} />
    <Metrics>{staff && <Stat icon="Users" title="Agency applications" value={queueCount("AGENCY_VERIFICATION")} note="Waiting for verification" tone="purple" />}<Stat icon="Image" title="Listings to review" value={queueCount("CONTENT_REVIEW")} note="Photos are attached" /><Stat icon="TriangleAlert" title="Missing photos" value={queueCount("QUALITY_FAILURE")} note="Cannot be approved" tone="red" />{staff && <Stat icon="Flag" title="Reports" value={queueCount("USER_REPORT") + queueCount("APPEAL")} note="Open reports" tone="orange" />}</Metrics>
    <div className="tabs">{tabs.map(([item, label]) => <button key={label} className={queue === item ? "selected" : ""} onClick={() => { list.setValue("queue", item); setCurrent(null); }}>{label}{item && <em> {queueCount(item)}</em>}</button>)}</div>
    <Gate state={view}>{(data) => {
      const visible = data.data || [];
      return <><div className="approval"><section className="review-list card">{visible.map((row: any) => <button key={row.id} className={current?.id === row.id ? "selected-item" : ""} onClick={() => setCurrent(row)}>{row.coverUrl && <Thumb url={row.coverUrl} />}<p><b>{row.subject}</b><small>{pretty(row.queue)} · {row.agency?.name || "No agency"} · {row.reason}</small></p><Badge status={row.priority === "HIGH" || row.priority === "High" ? "HIGH" : "ACTIVE"}>{pretty(row.priority)}</Badge></button>)}{!visible.length && <div className="empty">Nothing is waiting in this queue.</div>}</section>
      <section className="review-detail card">{current ? <><div className="panel-head">{current.coverUrl && <Thumb url={current.coverUrl} />}<div><h2>{current.subject}</h2><p className="muted">{pretty(current.queue)} · {current.agency?.name || "No agency"}</p></div><Badge status={current.priority === "HIGH" || current.priority === "High" ? "HIGH" : "ACTIVE"}>{pretty(current.priority)}</Badge></div><div className="kv"><span>Why it is here</span><b>{current.reason}</b><span>Record</span><b>{pretty(current.entityType)}</b></div>{current.queue === "AGENCY_VERIFICATION" && <div className="kv"><span>Contact</span><b>{current.contactName || "—"}</b><span>Email</span><b>{current.email || "—"}</b><span>Phone</span><b>{current.phone || "—"}</b><span>Website</span><b>{current.website || "—"}</b><span>City</span><b>{current.city || "—"}</b><span>Address</span><b>{current.address || "—"}</b><span>Company number</span><b>{current.companyNumber || "—"}</b></div>}{current.documentUrls?.length > 0 && <div className="stack">{current.documentUrls.map((url: string) => <a key={url} className="btn outline sm" href={url} target="_blank" rel="noreferrer">Open document</a>)}</div>}{current.description && <p>{current.description}</p>}{blocked && <div className="error-box">This listing has no photos. Ask the agency to add photos before it can be approved.</div>}<label>Decision note<textarea value={reason} onChange={(event) => setReason(event.target.value)} /></label><div className="inline-actions">{canDecide && <><button className="btn gold" disabled={blocked} onClick={() => decide(current.id, "APPROVED")}>Approve</button><button className="btn outline" onClick={() => decide(current.id, "CHANGES_REQUESTED")}>Request changes</button><button className="btn outline" onClick={() => setPending("REJECTED")}>Reject</button>{staff && <button className="btn danger" onClick={() => setPending("TAKEN_DOWN")}>Take down</button>}</>}{current.entityType === "Property" && <button className="btn outline" onClick={() => go("property", current.entityId)}>Open property</button>}{staff && current.agency?.id && <button className="btn outline" onClick={() => go("agency", current.agency.id)}>Open agency</button>}</div><p className="muted">The decision, reviewer and note are stored.</p></> : <div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><small>Select an item to approve it, send it back, or reject it.</small></div>}</section></div>;
      <Pager data={data} page={page} setPage={(next) => list.setValue("page", String(next))} /></>
    }}</Gate>
    {pending && current && <ConfirmDialog title={`${pretty(pending)} this item?`} body={current.subject} reason={reason} onReason={setReason} danger busy={busy} confirmLabel={pretty(pending)} onCancel={() => setPending("")} onConfirm={() => decide(current.id, pending)} />}
  </>;
}

function Agencies({ go, countryQuery, session, notify }: { go: Go; countryQuery: string; session: Session; notify: Notify }) {
  const list = useUrlList(["q", "status", "payment", "page", "sort", "order"]);
  const page = Number(list.values.page || 1);
  const countries = useQuery("/api/platform/countries");
  const state = useQuery(list.ready ? `/api/agencies?page=${page}&pageSize=10&q=${encodeURIComponent(list.values.q)}&status=${list.values.status}&payment=${list.values.payment}&sort=${list.values.sort}&order=${list.values.order}${countryQuery ? `&${countryQuery}` : ""}` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  const blank = { name: "", countryCode: "", city: "", address: "", email: "", phone: "" };
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [pending, setPending] = useState<"" | "ACTIVE" | "SUSPENDED">("");
  const [reason, setReason] = useState("");
  const filtered = Boolean(list.values.q || list.values.status || list.values.payment);
  // Selection holds row positions, so a new page, filter or sort must clear it before a bulk action.
  useEffect(() => { setSelected([]); setPicked(0); }, [page, list.values.q, list.values.status, list.values.payment, list.values.sort, list.values.order, countryQuery]);
  const sortKeys = ["name", "country", "", "", "", "", "status", ""];
  function onSort(index: number) {
    const key = sortKeys[index];
    if (!key) return;
    const order = list.values.sort === key && list.values.order !== "asc" ? "asc" : "desc";
    list.setValue("sort", key);
    list.setValue("order", order);
  }
  function problems() {
    const next = {
      name: requiredText(form.name, "Name"),
      countryCode: form.countryCode ? "" : "Country is required.",
      city: requiredText(form.city, "City"),
      address: requiredText(form.address, "Address"),
      email: emailError(form.email),
      phone: phoneError(form.phone, form.countryCode),
    };
    setErrors(next);
    return Object.values(next).some(Boolean);
  }
  async function create() {
    if (problems()) return;
    setBusy(true);
    try {
      const row = await api("/api/agencies", { method: "POST", body: form });
      notify("Agency created.");
      setForm(blank);
      setShowForm(false);
      go("agency", row.id);
    } catch (error) { notify(error instanceof Error ? error.message : "Could not create"); }
    finally { setBusy(false); }
  }
  async function bulk(next: "ACTIVE" | "SUSPENDED") {
    const rows = selected.map((index) => state.data?.data?.[index]).filter(Boolean);
    if (!rows.length || reason.trim().length < 3) return;
    setBusy(true);
    const results = await Promise.allSettled(rows.map((row: any) => api(`/api/agencies/${row.id}/status`, { method: "POST", body: { status: next, reason } })));
    setBusy(false);
    setPending("");
    setReason("");
    setSelected([]);
    const failed = results.filter((result) => result.status === "rejected").length;
    notify(failed ? `${rows.length - failed} updated. ${failed} could not be changed.` : `${rows.length} ${rows.length === 1 ? "agency" : "agencies"} updated.`);
    state.reload();
  }
  return <><Head code="02 / 24" title="Agencies" sub="Manage agency accounts, listings and monthly fee payments.">
    {session.user.role !== "MAINTENANCE" && <button className="btn gold" onClick={() => setShowForm((open) => !open)}><Icons.Plus size={16} /> Invite agency</button>}
    <button className="btn outline" onClick={() => downloadCsv("agencies").catch((error) => notify(error.message))}><Icons.Download size={16} /> Export</button>
  </Head>
    {showForm && <section className="card panel stack"><h2>Invite an agency</h2><div className="field-grid">
      <Field label="Name" required error={errors.name}><input value={form.name} placeholder="Harbour & Co" onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
      <Field label="Email" required error={errors.email}><input value={form.email} placeholder="hello@harbour.com" onChange={(event) => setForm({ ...form, email: event.target.value })} /></Field>
      <Field label="Phone" required error={errors.phone}><input value={form.phone} placeholder="+60 12 345 6789" onChange={(event) => setForm({ ...form, phone: event.target.value })} /></Field>
      <Field label="Country" required error={errors.countryCode}><select value={form.countryCode} onChange={(event) => setForm({ ...form, countryCode: event.target.value })}><option value="">Choose a country</option>{(countries.data || []).filter((row: any) => row.active !== false).map((row: any) => <option key={row.code} value={row.code}>{row.name}</option>)}</select></Field>
      <Field label="City" required error={errors.city}><input value={form.city} placeholder="Penang" onChange={(event) => setForm({ ...form, city: event.target.value })} /></Field>
      <Field label="Address" required error={errors.address} className="full"><input value={form.address} placeholder="1 Beach Street" onChange={(event) => setForm({ ...form, address: event.target.value })} /></Field>
    </div><button className="btn gold" disabled={busy} onClick={create}>{busy ? "Creating…" : "Create agency"}</button></section>}
    <div className="filters"><input aria-label="Search agencies" value={list.values.q} placeholder="Search agency name or reference" onChange={(event) => list.setValue("q", event.target.value)} /><Select value={list.values.status} set={(value) => list.setValue("status", value)} options={["", "ACTIVE", "REVIEW", "RESTRICTED", "SUSPENDED", "DEACTIVATED"]} labels={["Account status", "Active", "Review", "Restricted", "Suspended", "Archived"]} /><Select value={list.values.payment} set={(value) => list.setValue("payment", value)} options={["", "ACTIVE", "TRIAL", "PAST_DUE", "OVERDUE"]} labels={["Payment status", "Active", "Trial", "Past due", "Overdue"]} />{filtered && <button className="btn ghost sm" onClick={list.clear}>Clear filters</button>}</div>
    <Gate state={view}>{(data) => {
      const current = data.data[picked] || data.data[0];
      return <div className="split"><div>
        {selected.length > 0 && session.user.role === "SUPER_ADMIN" && <div className="bulk-bar"><b>{selected.length} selected</b><button className="btn ghost sm" onClick={() => setSelected([])}>Clear</button><button className="btn outline sm" onClick={() => setPending("ACTIVE")}>Activate</button><button className="btn danger sm" onClick={() => setPending("SUSPENDED")}>Suspend</button></div>}
        <Table active={picked} selected={session.user.role === "SUPER_ADMIN" ? selected : undefined} onSelect={session.user.role === "SUPER_ADMIN" ? setSelected : undefined} empty="No agencies match. Clear filters" sort={sortKeys.includes(list.values.sort) ? { index: sortKeys.indexOf(list.values.sort), dir: list.values.order === "asc" ? "asc" : "desc" } : null} onSort={onSort} columns={["Agency", "Country", "Agents", "Live homes", "Plan", "Payment", "Account", ""]} rows={data.data.map((row: any) => [<Who key={row.id} name={row.name} sub={row.code} />, row.country, row.agentCount, row.availableProperties, row.plan || "Hidden", <Badge key="pay" status={row.paymentStatus || "ACTIVE"}>{pretty(row.paymentStatus || "Hidden")}</Badge>, <Badge key="st" status={row.status}>{pretty(row.status)}</Badge>, <button key="v" className="btn outline sm" onClick={(event) => { event.stopPropagation(); go("agency", row.id); }}>View</button>])} onRow={setPicked} /><Pager data={data} page={page} setPage={(value) => list.setValue("page", String(value))} />
      </div>
        {current && <aside className="card rail"><Avatar name={current.name} /><h2>{current.name}</h2><p className="muted">{current.country} · {current.code}</p><div className="kv"><span>Agents</span><b>{current.agentCount}</b><span>Live homes</span><b>{current.availableProperties}</b><span>Plan</span><b>{current.plan || "Hidden"}</b><span>Payment</span><b>{pretty(current.paymentStatus || "Hidden")}</b><span>Joined</span><b>{day(current.joinedAt)}</b></div><button className="btn gold" onClick={() => go("agency", current.id)}>Open agency profile</button></aside>}
      </div>;
    }}</Gate>
    {pending && <ConfirmDialog title={pending === "SUSPENDED" ? "Suspend selected agencies?" : "Activate selected agencies?"} body="This is written to the audit log. You can undo it from the notice if you are still on this page." reason={reason} onReason={setReason} danger={pending === "SUSPENDED"} busy={busy} confirmLabel={pending === "SUSPENDED" ? "Suspend" : "Activate"} onCancel={() => { setPending(""); setReason(""); }} onConfirm={() => bulk(pending)} />}
  </>;
}
function AgencyDetail({ id, go, notify, session }: { id: string; go: Go; notify: Notify; session: Session }) {
  const state = useQuery(id ? `/api/agencies/${id}` : null);
  const [tab, setTab] = useState("Overview");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState("");
  const [editing, setEditing] = useState(false);
  const [edit, setEdit] = useState<any>(null);
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  if (!id) return <PickFirst path="/api/agencies?pageSize=1" go={(value) => go("agency", value)} label="agency" />;
  async function status(next: string, previous: string) {
    setBusy(true);
    try {
      await api(`/api/agencies/${id}/status`, { method: "POST", body: { status: next, reason } });
      notify(next === "DEACTIVATED" ? "Agency archived." : `Status set to ${pretty(next)}.`, async () => {
        await api(`/api/agencies/${id}/status`, { method: "POST", body: { status: previous, reason: "Undone from the confirmation notice." } });
        state.reload();
      });
      setPending("");
      setReason("");
      state.reload();
    } catch (error) { notify(error instanceof Error ? error.message : "Could not change status"); }
    finally { setBusy(false); }
  }
  async function saveEdit(row: any) {
    const next = { name: requiredText(edit.name, "Name"), email: emailError(edit.email), phone: phoneError(edit.phone, row.countryCode), city: requiredText(edit.city, "City"), address: requiredText(edit.address, "Address") };
    setEditErrors(next);
    if (Object.values(next).some(Boolean)) return;
    setBusy(true);
    try {
      await api(`/api/agencies/${id}`, { method: "PATCH", body: edit });
      notify("Agency updated.");
      setEditing(false);
      state.reload();
    } catch (error) { notify(error instanceof Error ? error.message : "Could not save"); }
    finally { setBusy(false); }
  }
  return <Gate state={state}>{(row) => <>
    <Head code="03 / 24" title={row.name} sub={`${row.code} · ${row.city}, ${row.country} · Owner contact ${row.email} · Joined ${day(row.joinedAt)}`} crumb={session.user.kind === "staff" ? <div className="crumb"><button onClick={() => go("agencies")}>Agencies</button><span aria-hidden="true">›</span>{row.name}</div> : <div className="crumb">My agency</div>}>{(session.user.kind === "staff" || ["OWNER", "MANAGER"].includes(session.user.role)) && <button className="btn outline" onClick={() => { setEdit({ name: row.name, email: row.email, phone: row.phone, city: row.city, address: row.address, description: row.description || "", website: row.website || "" }); setEditing(true); }}>Edit</button>}{session.user.kind !== "staff" && <button className="btn gold" onClick={() => go("team")}><Icons.UserRoundCog size={16} /> Manage team</button>}{session.user.role === "SUPER_ADMIN" && row.status !== "DEACTIVATED" && <button className="btn danger" onClick={() => setPending("DEACTIVATED")}>Archive</button>}<Badge status={row.verification}>{pretty(row.verification)}</Badge><Badge status={row.status}>{pretty(row.status)}</Badge></Head>
    {row.financeHidden && <div className="banner">Subscription fees and invoices are hidden for this role.</div>}
    <div className="tabs">{["Overview", "Agents", "Projects", "Properties", "Media", "Leads", "Appointments", "Outcomes", "Subscription", "Invoices", "Activity"].map((item) => <button key={item} className={tab === item ? "selected" : ""} onClick={() => setTab(item)}>{item}</button>)}</div>
    {tab === "Overview" && <><Metrics><Stat icon="Users" title="Agent accounts" value={row.agentCount} note={`Allowance ${row.agentAllowance}`} /><Stat icon="House" title="Available properties" value={row.availableProperties} note={`Listing allowance ${row.listingAllowance}`} tone="purple" /><Stat icon="MessageSquareText" title="Leads on file" value={row.leads.length} note="Latest page" tone="pink" /><Stat icon="CalendarCheck" title="Appointments" value={row.appointments.length} note="Latest page" tone="green" /></Metrics><div className="grid two"><section className="card panel"><h2>Agency contact</h2><div className="kv"><span>Email</span><b>{row.email}</b><span>Phone</span><b>{row.phone}</b><span>Website</span><b>{row.website || "—"}</b><span>Address</span><b>{row.address}</b><span>Last activity</span><b>{when(row.lastActivityAt)}</b>{row.companyNumber ? <><span>Company number</span><b>{row.companyNumber}</b></> : null}{row.contactName ? <><span>Requested by</span><b>{row.contactName}</b></> : null}</div>{row.documentUrls?.length > 0 && <div className="stack" style={{ marginTop: 12 }}><b>Company documents</b>{row.documentUrls.map((url: string) => <a key={url} href={url} target="_blank" rel="noreferrer">{url.split("/").pop()}</a>)}</div>}<p>{row.description}</p>{editing && <div className="field-grid" style={{ marginTop: 12 }}><Field label="Name" required error={editErrors.name}><input value={edit.name} onChange={(event) => setEdit({ ...edit, name: event.target.value })} /></Field><Field label="Email" required error={editErrors.email}><input value={edit.email} onChange={(event) => setEdit({ ...edit, email: event.target.value })} /></Field><Field label="Phone" required error={editErrors.phone}><input value={edit.phone} onChange={(event) => setEdit({ ...edit, phone: event.target.value })} /></Field><Field label="City" required error={editErrors.city}><input value={edit.city} onChange={(event) => setEdit({ ...edit, city: event.target.value })} /></Field><Field label="Address" required error={editErrors.address} className="full"><input value={edit.address} onChange={(event) => setEdit({ ...edit, address: event.target.value })} /></Field><label className="full">Website<input value={edit.website} placeholder="https://" onChange={(event) => setEdit({ ...edit, website: event.target.value })} /></label><label className="full">Description<textarea value={edit.description} onChange={(event) => setEdit({ ...edit, description: event.target.value })} /></label><div className="inline-actions"><button className="btn gold" disabled={busy} onClick={() => saveEdit(row)}>{busy ? "Saving…" : "Save changes"}</button><button className="btn outline" onClick={() => setEditing(false)}>Cancel</button></div></div>}{session.user.role !== "MAINTENANCE" && session.user.kind === "staff" && <div className="inline-actions" style={{ marginTop: 12 }}><button className="btn gold" onClick={() => setPending("ACTIVE")}>Activate</button>{session.user.role === "SUPER_ADMIN" && <><button className="btn outline" onClick={() => setPending("RESTRICTED")}>Restrict</button><button className="btn danger" onClick={() => setPending("SUSPENDED")}>Suspend</button></>}</div>}</section><section className="card panel"><h2>Subscription and payments</h2>{row.subscription ? <div className="kv"><span>Plan</span><b>{row.subscription.plan}</b><span>Status</span><b>{pretty(row.subscription.status)}</b><span>Fee</span><b>{money(row.subscription.monthlyFee, row.subscription.currency)}</b><span>Renews</span><b>{day(row.subscription.renewsAt)}</b></div> : <div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><small>No subscription is visible for this role.</small></div>}<div className="inline-actions"><button className="btn gold" onClick={() => setTab("Invoices")}>View invoices</button><button className="btn outline" onClick={() => setTab("Subscription")}>Manage subscription</button></div></section></div>
      <div className="grid two"><section className="card panel"><h2>Projects</h2><div className="project-grid" style={{ gridTemplateColumns: "1fr 1fr 1fr" }}>{row.projects.slice(0, 3).map((project: any) => <button key={project.id} className="card" style={{ textAlign: "left", padding: 0, overflow: "hidden" }} onClick={() => go("project", project.id)}><div className="project-img" style={{ height: 90, backgroundImage: `url(${project.imageUrl || "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=70"})` }} /><div style={{ padding: 10 }}><b>{project.name}</b><p className="muted">{project.city}</p></div></button>)}</div></section><section className="card panel"><h2>Recent activity</h2>{row.activity.slice(0, 5).map((item: any) => <div className="timeline-item" key={item.id}><b>{pretty(item.action)}</b><small>{item.actorName} · {when(item.createdAt)}</small></div>)}</section></div></>}
    {tab === "Agents" && <Table columns={["Name", "Role", "Status"]} rows={row.agents.map((agent: any) => [agent.name, agent.role, agent.status])} onRow={(index) => go("agent", row.agents[index].id)} />}
    {tab === "Projects" && <Table columns={["Project", "City"]} rows={row.projects.map((project: any) => [project.name, project.city])} onRow={(index) => go("project", row.projects[index].id)} />}
    {tab === "Properties" && <Table columns={["Reference", "Title", "Status"]} rows={row.properties.map((property: any) => [property.reference, property.title, property.status])} onRow={(index) => go("property", row.properties[index].id)} />}
    {tab === "Media" && <Table columns={["Caption", "Plays", "Publication"]} rows={row.media.map((reel: any) => [reel.caption, reel.plays, reel.publication])} />}
    {tab === "Leads" && <Table columns={["Customer", "Summary", "Status"]} rows={row.leads.map((lead: any) => [lead.freeUser.name, lead.summary, lead.status])} />}
    {tab === "Appointments" && <Table columns={["When", "Status"]} rows={row.appointments.map((item: any) => [when(item.startsAt), item.status])} />}
    {tab === "Outcomes" && <Table columns={["Outcome", "Days", "Note"]} rows={row.outcomes.map((item: any) => [item.outcome, item.advertisedDays, item.note])} />}
    {tab === "Subscription" && <section className="card panel">{row.subscription ? <div className="kv"><span>Plan</span><b>{row.subscription.plan}</b><span>Status</span><b>{row.subscription.status}</b><span>Fee</span><b>{money(row.subscription.monthlyFee, row.subscription.currency)}</b><span>Renews</span><b>{when(row.subscription.renewsAt)}</b></div> : <div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><small>No subscription is visible for this role.</small></div>}</section>}
    {tab === "Invoices" && <Table columns={["Number", "Amount", "Paid", "Status"]} rows={(row.invoices || []).map((invoice: any) => [invoice.number, money(invoice.amount, invoice.currency), money(invoice.amountPaid, invoice.currency), invoice.status])} />}
    {tab === "Activity" && <Table columns={["When", "Actor", "Action", "Detail"]} rows={row.activity.map((item: any) => [when(item.createdAt), item.actorName, item.action, item.detail])} />}
    {pending && <ConfirmDialog title={pending === "DEACTIVATED" ? `Archive ${row.name}?` : `${pretty(pending)} ${row.name}?`} body={pending === "DEACTIVATED" ? "Archived agencies stay on file and disappear from the default directory. Only a super admin can do this." : "The reason is stored on the audit log. You can undo this from the notice."} reason={reason} onReason={setReason} danger={pending === "SUSPENDED" || pending === "DEACTIVATED"} busy={busy} confirmLabel={pending === "DEACTIVATED" ? "Archive" : pretty(pending)} onCancel={() => { setPending(""); setReason(""); }} onConfirm={() => status(pending, row.status)} />}
  </>}</Gate>;
}

function Users({ go, countryQuery, notify }: { go: Go; countryQuery: string; notify: Notify }) {
  const list = useUrlList(["q", "status", "page", "sort", "order"]);
  const page = Number(list.values.page || 1);
  const state = useQuery(list.ready ? `/api/users?page=${page}&pageSize=10&q=${encodeURIComponent(list.values.q)}&status=${list.values.status}&sort=${list.values.sort}&order=${list.values.order}${countryQuery ? `&${countryQuery}` : ""}` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  const [picked, setPicked] = useState(0);
  const sortKeys = ["name", "", "", "", "", "date", "status"];
  const filtered = Boolean(list.values.q || list.values.status);
  return <><Head code="11 / 24" title="Users" sub="Property seekers using PlaceIn — separate from agencies and agents."><span className="badge slate">Free accounts · No billing</span><button className="btn outline" onClick={() => downloadCsv("users").catch((error) => notify(error.message))}><Icons.Download size={16} /> Export</button></Head>
    <Note>This directory lists registered accounts. Guest usage appears in app analytics. Search, filters and pages run on the server.</Note>
    <div className="filters"><input aria-label="Search users" value={list.values.q} placeholder="Search by name or email" onChange={(event) => list.setValue("q", event.target.value)} /><Select value={list.values.status} set={(value) => list.setValue("status", value)} options={["", "ACTIVE", "DELETION_REQUESTED", "DEACTIVATED"]} labels={["Account status", "Active", "Deletion requested", "Deactivated"]} />{filtered && <button className="btn ghost sm" onClick={list.clear}>Clear filters</button>}</div>
    <Gate state={view}>{(data) => {
      const current = data.data[picked] || data.data[0];
      return <><Metrics><Stat icon="Users" title="Registered users" value={data.registeredUsers} note="Current accounts" /><Stat icon="Filter" title="Matching filter" value={data.filteredCount} note="This search" tone="purple" /><Stat icon="UserPlus" title="On this page" value={data.data.length} note={`Page ${data.page}`} tone="green" /><Stat icon="Shield" title="Deletion requests" value={data.deletionRequests ?? 0} note="All accounts" tone="orange" /></Metrics>
        <div className="split"><div><Table active={picked} empty="No users match. Clear filters" sort={sortKeys.includes(list.values.sort) ? { index: sortKeys.indexOf(list.values.sort), dir: list.values.order === "asc" ? "asc" : "desc" } : null} onSort={(index) => { const key = sortKeys[index]; if (!key) return; list.setValue("order", list.values.sort === key && list.values.order !== "asc" ? "asc" : "desc"); list.setValue("sort", key); }} columns={["User", "Country", "Enquiries", "Offers", "Appointments", "Last active", "Status"]} rows={data.data.map((row: any) => [<Who key={row.id} name={row.name} sub={row.email} />, row.countryName, row._count.enquiries, row._count.offers, row._count.appointments, day(row.lastActivityAt), <Badge key="s" status={row.status}>{pretty(row.status)}</Badge>])} onRow={setPicked} /><Pager data={data} page={page} setPage={(value) => list.setValue("page", String(value))} /></div>
          {current && <aside className="card rail"><Avatar name={current.name} /><h2>{current.name}</h2><p className="muted">{current.email} · {current.countryName}</p><div className="kv"><span>Enquiries</span><b>{current._count.enquiries}</b><span>Offers</span><b>{current._count.offers}</b><span>Appointments</span><b>{current._count.appointments}</b><span>Status</span><b>{pretty(current.status)}</b></div><button className="btn gold" onClick={() => go("user", current.id)}>Open user profile</button><button className="btn outline" onClick={() => go("offers")}>View buyer activity</button></aside>}
        </div></>;
    }}</Gate></>;
}
function UserDetail({ id, go, notify }: { id: string; go: Go; notify: Notify }) {
  const state = useQuery(id ? `/api/users/${id}` : null);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState("");
  const [busy, setBusy] = useState(false);
  if (!id) return <PickFirst path="/api/users?pageSize=1" go={(value) => go("user", value)} label="user" />;
  async function act(path: string) {
    if (reason.trim().length < 3) { notify("Add a reason before continuing."); return; }
    setBusy(true);
    try { await api(path, { method: "POST", body: { reason } }); notify("Saved."); setPending(""); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not save"); }
    finally { setBusy(false); }
  }
  return <Gate state={state}>{(row) => {
    const latestOffer = row.offers?.[0];
    return <><Head code="12 / 24" title="User profile and activity" sub="Free property seekers are not billed." crumb={<div className="crumb"><button onClick={() => go("users")}>Users</button><span aria-hidden="true">›</span>{row.name}</div>}><span className="badge slate">Free account · No billing</span><button className="btn gold" onClick={() => go("offers")}>View buyer activity</button></Head>
      <section className="card profile-strip"><Avatar name={row.name} className="lg" /><div><h2 style={{ margin: 0 }}>{row.name}</h2><p className="muted">{row.email}</p></div><div className="profile-meta"><div><span>Country</span><b>{row.countryName}</b></div><div><span>Registered</span><b>{day(row.registeredAt)}</b></div><div><span>Last active</span><b>{when(row.lastActivityAt)}</b></div><div><span>Account</span><Badge status={row.status}>{pretty(row.status)}</Badge></div></div></section>
      <Note>{row.privacy}</Note>
      <Metrics><Stat icon="MessageSquareText" title="Enquiries" value={row.enquiries.length} note="On this profile" /><Stat icon="FileText" title="Offers" value={row.offers.length} note="An accepted offer is not a purchase" tone="purple" /><Stat icon="CalendarCheck" title="Appointments" value={row.appointments.length} note="Including past bookings" tone="green" /><Stat icon="Shield" title="Privacy requests" value={row.deletionRequestedAt ? "Open" : "None"} note={row.deletionConfirmedAt ? "Anonymised" : "Deletion state"} tone="orange" /></Metrics>
      <div className="grid two"><section className="card panel"><h2>Recent enquiries</h2><Table columns={["When", "Property", "Agency", "Status"]} rows={row.enquiries.map((item: any) => [when(item.createdAt), item.property, item.agency, <Badge key={item.id} status={item.status}>{pretty(item.status)}</Badge>])} /></section>
        <section className="card panel"><h2>Latest offer</h2>{latestOffer ? <div className="kv"><span>Amount</span><b>{money(latestOffer.amount, latestOffer.currency)}</b><span>Status</span><b>{pretty(latestOffer.status)}</b><span>Property</span><b>{latestOffer.property?.title || latestOffer.property || "—"}</b></div> : <div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><small>No offer is on file. An accepted offer is not a completed purchase.</small></div>}<button className="btn outline" onClick={() => go("offers")}>View buyer activity</button></section></div>
      <div className="grid two"><section className="card panel"><h2>Appointments</h2><Table columns={["When", "Property", "Agency", "Status"]} rows={row.appointments.map((item: any) => [when(item.startsAt), item.property?.title || "—", item.agency?.name || "—", <Badge key={item.id} status={item.status}>{pretty(item.status)}</Badge>])} /></section>
        <section className="card panel stack"><h2>Support and privacy</h2><label>Reason <abbr className="req" title="Required">*</abbr><textarea value={reason} placeholder="Why is this change being made?" onChange={(event) => setReason(event.target.value)} /></label><div className="inline-actions"><button className="btn gold" disabled={busy} onClick={() => act(`/api/users/${row.id}/support`)}>Open support ticket</button><button className="btn outline" disabled={busy} onClick={() => act(`/api/users/${row.id}/deletion-request`)}>Request deletion</button><button className="btn danger" onClick={() => setPending("anonymise")}>Anonymise</button></div></section></div>
      {pending && <ConfirmDialog title={`Anonymise ${row.name}?`} body="The name, email and phone are removed. Enquiry history stays. This cannot be undone." reason={reason} onReason={setReason} danger busy={busy} confirmLabel="Anonymise" onCancel={() => setPending("")} onConfirm={() => act(`/api/users/${row.id}/confirm-deletion`)} />}
    </>;
  }}</Gate>;
}

function Analytics({ view, countryQuery }: { view: View; countryQuery: string }) {
  const staff = view === "analytics";
  const report = !staff && (view === "insights" || view === "audience");
  const state = useQuery(staff ? `/api/platform/analytics${countryQuery ? `?${countryQuery}` : ""}` : report ? "/api/dashboard/agency?report=1" : "/api/reels?pageSize=20");
  if (view === "audience") return <Gate state={state}>{(data) => {
    if (data.reporting === false) return <><Head code="22 / 22" title="Audience and engagement" sub="Followers and profile visits are kept apart from listing and reel results." /><Note>Reporting is turned off for this account. An owner can allow it from the agent’s permissions.</Note></>;
    const audience = data.audience || {};
    const listing = audience.listing || {};
    const reel = audience.reel || {};
    const rows = [...(data.topReels || data.data || [])].sort((a: any, b: any) => Number(b.plays || 0) - Number(a.plays || 0));
    const pct = (value: any) => value == null ? null : Math.round(Number(value) <= 1 ? Number(value) * 100 : Number(value));
    const total = (key: string) => rows.reduce((sum: number, row: any) => sum + Number(row[key] || 0), 0);
    const topPlays = Math.max(1, ...rows.map((row: any) => Number(row.plays || 0)));
    return <><Head code="22 / 22" title="Audience and engagement" sub="Followers and profile visits are kept apart from listing and reel results." />
      <Metrics><Stat icon="Users" title="Followers" value={Number(data.followers || 0).toLocaleString()} note={`${Number(data.newFollowers || 0).toLocaleString()} new this month`} /><Stat icon="UserRound" title="Profile opens" value={Number(audience.profileOpens || 0).toLocaleString()} note={`${Number(audience.newFollowersInWindow || 0).toLocaleString()} new follows in 30 days`} tone="purple" /><Stat icon="Eye" title="Listing views" value={Number(listing.views || 0).toLocaleString()} note={`${Number(listing.uniqueViewers || 0).toLocaleString()} unique viewers`} tone="green" /><Stat icon="CirclePlay" title="Reel plays" value={Number(reel.plays || total("plays") || 0).toLocaleString()} note="Not included in profile opens" tone="pink" /></Metrics>
      <Note>Profile opens count visits to an agent profile. Listing views, saves and enquiries stay on the property. Reel plays, watch time, likes and saves stay on the reel.</Note>
      <div className="grid two"><Series series={audience.followerSeries} label="New followers" field="followers" /><Series series={audience.followerSeries} label="Profile opens" field="profileOpens" /></div>
      <Metrics><Stat icon="Bookmark" title="Listing saves" value={Number(listing.saves || 0).toLocaleString()} note={`${Number(listing.shares || 0).toLocaleString()} listing shares`} /><Stat icon="MessageSquareText" title="Listing enquiries" value={Number(listing.enquiries || 0).toLocaleString()} note={`${Number(listing.viewings || 0).toLocaleString()} completed viewings`} tone="pink" /><Stat icon="Heart" title="Reel likes" value={Number(reel.likes || 0).toLocaleString()} note={`${Number(reel.saves || 0).toLocaleString()} reel saves`} tone="purple" /><Stat icon="Share2" title="Reel shares" value={Number(reel.shares || 0).toLocaleString()} note={clock(reel.watchTimeSec)} tone="green" /></Metrics>
      <Table columns={["#", "Reel", "Plays", "Watch time", "Completion", "Likes", "Saves", "Shares"]} rows={rows.map((row: any, index: number) => [
        <span key="rank" className={`rank${index < 3 ? " top" : ""}`}>{index + 1}</span>,
        <div className="who" key={row.id}><Thumb url={row.coverUrl} /><p><b>{row.caption}</b><small>{row.property?.title || "No property"} · {row.agent?.name || row.agency?.name || "—"}</small></p></div>,
        <span key="pl" className="cell-meter"><i style={{ width: `${(Number(row.plays || 0) / topPlays) * 100}%` }} /><b>{Number(row.plays || 0).toLocaleString()}</b></span>,
        <span key="wt" className="num">{clock(row.watchTimeSec)}</span>,
        pct(row.completionRate) == null ? "—" : <span key="cr" className="cell-meter green"><i style={{ width: `${pct(row.completionRate)}%` }} /><b>{pct(row.completionRate)}%</b></span>,
        Number(row.likes || 0), Number(row.saves || 0), Number(row.shares || 0),
      ])} />
    </>;
  }}</Gate>;
  if (view === "insights") return <Gate state={state}>{(data) => <><Head code="21 / 22" title="Performance analytics" sub="The same results, split by property, project and agent." /><Metrics><Stat icon="Eye" title="Reel plays" value={Number(data.reelPlays || 0).toLocaleString()} note={`${Number(data.completions || 0).toLocaleString()} finished watching`} /><Stat icon="Timer" title="Watch time" value={clock(data.watchTimeSec)} note="All plays combined" tone="purple" /><Stat icon="Heart" title="Likes and saves" value={`${Number(data.likes || 0).toLocaleString()} / ${Number(data.saves || 0).toLocaleString()}`} note={`${Number(data.shares || 0).toLocaleString()} shares`} tone="pink" /><Stat icon="CalendarCheck" title="Completed viewings" value={Number(data.confirmedViewings || 0).toLocaleString()} note={`${data.enquiriesThisMonth} enquiries this month`} tone="green" /></Metrics>{data.reporting === false ? <Note>Reporting is turned off for this account. An owner can allow it from the agent’s permissions.</Note> : <><Note>Views are listing opens. Watch time, likes and reel saves come from the reels on that listing. A person who opens two listings is counted once in each row.</Note><Breakdown title="By property" rows={data.breakdown?.byProperty} /><Breakdown title="By project" rows={data.breakdown?.byProject} /><Breakdown title="By agent" rows={data.breakdown?.byAgent} /></>}</>}</Gate>;
  return <Gate state={state}>{(data) => <><Head code="16 / 24" title="App usage and audience analytics" sub={`Period ${day(data.period.from)} to ${day(data.period.to)}. Last metric day ${day(data.sourceUpdatedAt)}.`} />
    <Note>{data.note} Downloads, accounts, login events and active users are separate measures. Comparison with a previous month is not shown because this feed has period totals only.</Note>
    <Metrics><Stat icon="Download" title="App downloads" value={(data.downloads.ios + data.downloads.android).toLocaleString()} note={`iOS ${data.downloads.ios.toLocaleString()} · Android ${data.downloads.android.toLocaleString()}`} /><Stat icon="UserPlus" title="Registrations" value={data.registrations.toLocaleString()} note="New accounts in the period" tone="purple" /><Stat icon="Activity" title="Active user days" value={data.activeUsers.toLocaleString()} note={`${data.guestUsers.toLocaleString()} estimated guest events`} tone="green" /><Stat icon="Clock" title="Avg session" value={clock(data.averageSessionSec)} note={`${data.logins.toLocaleString()} login events are separate`} tone="orange" /></Metrics>
    <Metrics><Stat icon="Eye" title="Property views" value={data.propertyViews.toLocaleString()} note="Thresholded, deduplicated" /><Stat icon="CirclePlay" title="Reel plays" value={data.reelPlays.toLocaleString()} note={`${data.completions.toLocaleString()} completions`} tone="purple" /><Stat icon="Heart" title="Likes" value={data.likes.toLocaleString()} note={`${data.saves.toLocaleString()} saves`} tone="pink" /><Stat icon="Timer" title="Watch time" value={clock(data.watchTimeSec)} note="Total across plays" /></Metrics>
    <Metrics><Stat icon="MessageSquareText" title="Enquiries" value={data.enquiries.toLocaleString()} note="From the app" tone="pink" /><Stat icon="FileText" title="Offers" value={data.offers.toLocaleString()} note="Submissions" tone="purple" /><Stat icon="CalendarCheck" title="Bookings" value={data.bookings.toLocaleString()} note="Appointment records" tone="green" /><Stat icon="Search" title="Searches" value={data.searches.toLocaleString()} note="Known automated traffic excluded" /></Metrics>
    <section className="card panel"><h2>Metric definitions</h2><Table columns={["Metric", "Definition", "Source"]} rows={data.definitions.map((row: any) => [row.title, row.definition, row.source])} /></section>
  </>}</Gate>;
}
function Countries({ notify, session }: { notify: Notify; session: Session }) {
  const state = useQuery("/api/platform/countries");
  const canManage = session.user.role === "SUPER_ADMIN" || session.user.role === "ADMIN_SUPPORT";
  const [reason, setReason] = useState("");
  const [picked, setPicked] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ code: "", name: "", currency: "", timezone: "", language: "" });
  const [edit, setEdit] = useState<any>(null);
  async function saveCountry(path: string, body: unknown) {
    if (reason.trim().length < 3) { notify("Add a reason before saving a country."); return; }
    setBusy(true);
    try { await api(path, { method: path.endsWith("/countries") ? "POST" : "PATCH", body: { ...(body as object), reason } }); notify("Country saved."); setShowForm(false); setEdit(null); setReason(""); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not update"); }
    finally { setBusy(false); }
  }
  return <><Head code="17 / 24" title="Countries" sub="Compare audience activity, property demand and agency performance. User country and property country are different bases.">{canManage && <button className="btn gold" onClick={() => setShowForm((open) => !open)}><Icons.Plus size={16} /> Add country</button>}</Head>
    {!canManage && <div className="banner">This page is read-only for your role.</div>}
    <Note>These figures follow each country’s stored audience record. They are not the same base as the property’s listing country.</Note>
    {showForm && canManage && <section className="card panel stack"><h2>Add a country</h2><div className="field-grid"><Field label="Code" required><input value={form.code} placeholder="BN" maxLength={3} onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })} /></Field><Field label="Name" required><input value={form.name} placeholder="Brunei" onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field><Field label="Currency" required><input value={form.currency} placeholder="BND" maxLength={3} onChange={(event) => setForm({ ...form, currency: event.target.value.toUpperCase() })} /></Field><Field label="Timezone" required><input value={form.timezone} placeholder="Asia/Brunei" onChange={(event) => setForm({ ...form, timezone: event.target.value })} /></Field><Field label="Language" required><input value={form.language} placeholder="English" onChange={(event) => setForm({ ...form, language: event.target.value })} /></Field></div><label>Reason <abbr className="req" title="Required">*</abbr><textarea value={reason} placeholder="Why is this country being added?" onChange={(event) => setReason(event.target.value)} /></label><button className="btn gold" disabled={busy} onClick={() => saveCountry("/api/platform/countries", form)}>{busy ? "Saving…" : "Save country"}</button></section>}
    <Gate state={state}>{(rows) => {
      const list = rows as any[];
      const current = list[picked] || list[0];
      const users = list.reduce((sum, row) => sum + Number(row.activeUsers || 0), 0);
      const income = list.every((row) => row.subscriptionIncomeGbp === undefined) ? null : list.reduce((sum, row) => sum + Number(row.subscriptionIncomeGbp || 0), 0);
      const maxEnquiries = Math.max(1, ...list.map((row) => Number(row.enquiries || 0)));
      return <>
        <Metrics><Stat icon="Globe2" title="Active countries" value={list.filter((row) => row.active).length} note={`${list.length} configured`} /><Stat icon="Building2" title="Countries with agencies" value={list.filter((row) => row.agencies > 0).length} note="At least one agency" tone="purple" /><Stat icon="Users" title="Active users" value={users.toLocaleString()} note="Sum of country records" tone="orange" /><Stat icon="Coins" title="Subscription income" value={income == null ? "Hidden" : `£${Math.round(income).toLocaleString()}`} note={session.user.financeAccess ? "GBP reporting currency" : "Finance access required"} tone="green" /></Metrics>
        <div className="split"><div>
          <Table active={picked} columns={["Country", "Active users", "Agencies", "Views", "Enquiries", "Income"]} rows={list.map((row) => [row.name, Number(row.activeUsers || 0).toLocaleString(), row.agencies, Number(row.propertyViews || 0).toLocaleString(), row.enquiries, row.subscriptionIncomeGbp === undefined ? "Hidden" : `£${Math.round(row.subscriptionIncomeGbp)}`])} onRow={setPicked} />
          <section className="card panel"><h2>Property demand by recorded enquiries</h2>{list.map((row) => <div className="meter" key={row.id}><span style={{ width: 140 }}>{row.name}</span><i style={{ width: `${(Number(row.enquiries || 0) / maxEnquiries) * 100}%` }} /><b>{row.enquiries}</b></div>)}</section>
        </div>
          <aside className="card rail">{current && <>
            <h2>{current.name}</h2><Badge status={current.active ? "ACTIVE" : "DEACTIVATED"}>{current.active ? "Active" : "Off"}</Badge>
            <div className="kv"><span>Currency</span><b>{current.currency}</b><span>Timezone</span><b>{current.timezone}</b><span>Language</span><b>{current.language}</b><span>Agencies</span><b>{current.agencies}</b><span>Active users</span><b>{Number(current.activeUsers || 0).toLocaleString()}</b><span>Views</span><b>{Number(current.propertyViews || 0).toLocaleString()}</b><span>Enquiries</span><b>{current.enquiries}</b><span>Offers</span><b>{current.offers}</b><span>Bookings</span><b>{current.bookings}</b><span>Income</span><b>{current.subscriptionIncomeGbp === undefined ? "Hidden" : `£${Math.round(current.subscriptionIncomeGbp)}`}</b></div>
            {canManage && <div className="stack">{edit?.id === current.id && !edit.toggle ? <><Field label="Name" required><input value={edit.name} onChange={(event) => setEdit({ ...edit, name: event.target.value })} /></Field><Field label="Currency" required><input value={edit.currency} onChange={(event) => setEdit({ ...edit, currency: event.target.value })} /></Field><Field label="Timezone" required><input value={edit.timezone} onChange={(event) => setEdit({ ...edit, timezone: event.target.value })} /></Field><Field label="Language" required><input value={edit.language} onChange={(event) => setEdit({ ...edit, language: event.target.value })} /></Field><label>Reason <abbr className="req" title="Required">*</abbr><textarea value={reason} placeholder="Why is this change being made?" onChange={(event) => setReason(event.target.value)} /></label><div className="inline-actions"><button className="btn gold" disabled={busy} onClick={() => saveCountry(`/api/platform/countries/${current.id}`, { name: edit.name, currency: edit.currency, timezone: edit.timezone, language: edit.language, active: current.active })}>{busy ? "Saving…" : "Save"}</button><button className="btn outline" onClick={() => setEdit(null)}>Cancel</button></div></> : <div className="inline-actions"><button className="btn outline" onClick={() => setEdit({ id: current.id, name: current.name, currency: current.currency, timezone: current.timezone, language: current.language })}>Edit</button><button className="btn outline" onClick={() => { setReason(""); setEdit({ id: current.id, toggle: true, active: !current.active }); }}>{current.active ? "Turn off" : "Turn on"}</button></div>}{edit?.toggle && edit.id === current.id && <ConfirmDialog title={`${current.active ? "Turn off" : "Turn on"} ${current.name}?`} body="Agencies already using this country stay in place." reason={reason} onReason={setReason} busy={busy} confirmLabel={current.active ? "Turn off" : "Turn on"} onCancel={() => setEdit(null)} onConfirm={() => saveCountry(`/api/platform/countries/${current.id}`, { active: !current.active })} />}</div>}
          </>}</aside></div>
      </>;
    }}</Gate></>;
}

function Subscriptions({ notify, session, go }: { notify: (s: string) => void; session: Session; go: Go }) {
  const list = useUrlList(["page"]);
  const page = Number(list.values.page || 1);
  const state = useQuery(list.ready ? `/api/subscriptions?page=${page}&pageSize=10` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  const [plan, setPlan] = useState("GROWTH");
  const [effectiveOn, setEffectiveOn] = useState("2026-11-01");
  const [reason, setReason] = useState("Agency asked to change allowance.");
  const [picked, setPicked] = useState(0);
  async function change(id: string) {
    try { await api(`/api/subscriptions/${id}/plan`, { method: "POST", body: { plan, effectiveOn, reason } }); notify("Plan change recorded with an effective date."); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not change plan"); }
  }
  return <><Head code="18 / 24" title="Agency subscription management" sub="Manage agency monthly plans, trials and account allowances. Free users stay outside this billing system."><button className="btn outline" onClick={() => go("invoices")}>View payments</button></Head>
    <Gate state={view}>{(data) => {
      const rows = data.data || [];
      const current = rows[picked] || rows[0];
      const count = (status: string) => rows.filter((row: any) => row.status === status).length;
      return <>
        <Metrics><Stat icon="Users" title="Active paid" value={data.activeCount ?? count("ACTIVE")} note={`${data.total} subscriptions`} tone="green" /><Stat icon="FlaskConical" title="Trial agencies" value={data.trialCount ?? count("TRIAL")} note="Trial is not a free-user account" tone="purple" /><Stat icon="Clock" title="Trials ending" value={data.trialsEnding} note="Within 7 days" tone="red" /><Stat icon="CircleX" title="Past due or cancelled" value={data.pastDueCount ?? count("PAST_DUE") + count("CANCELLED")} note="All subscriptions" tone="orange" /></Metrics>
        <Note>{data.rules.trial} {data.rules.overdue} {data.rules.commission}</Note>
        <div className="split"><div>
          <Table active={picked} columns={["Agency", "Plan", "Allowance", "Status", "Fee", "Next billing"]} rows={rows.map((row: any) => [<Who key={row.id} name={row.agency.name} sub={row.agency.country} />, pretty(row.plan), `${row.agency.agentAllowance} agents · ${row.agency.listingAllowance} listings`, <Badge key="s" status={row.status}>{pretty(row.status)}</Badge>, data.financeHidden ? "Hidden" : money(row.monthlyFee, row.currency), day(row.renewsAt)])} onRow={setPicked} /><Pager data={data} page={page} setPage={(next) => list.setValue("page", String(next))} />
        </div>
          <aside className="card rail">{current && <>
            <div className="panel-head"><Avatar name={current.agency.name} /><div><h2>{current.agency.name}</h2><p className="muted">{current.agency.country}</p></div><Badge status={current.status}>{pretty(current.status)}</Badge></div>
            <div className="kv"><span>Plan</span><b>{pretty(current.plan)}</b><span>Monthly fee</span><b>{data.financeHidden ? "Hidden" : money(current.monthlyFee, current.currency)}</b><span>Renews</span><b>{day(current.renewsAt)}</b><span>Trial ends</span><b>{day(current.trialEndsAt)}</b><span>Agents</span><b>{current.agency.agentAllowance}</b><span>Listings</span><b>{current.agency.listingAllowance}</b></div>
            {session.user.financeAccess && <div className="stack"><Select value={plan} set={setPlan} options={["STARTER", "GROWTH", "PROFESSIONAL", "ENTERPRISE"]} /><input type="date" value={effectiveOn} onChange={(event) => setEffectiveOn(event.target.value)} /><textarea value={reason} onChange={(event) => setReason(event.target.value)} /><button className="btn gold" onClick={() => change(current.id)}>Schedule plan change</button></div>}
            <div className="inline-actions"><button className="btn outline" onClick={() => go("agency", current.agency.id)}>View agency</button><button className="btn outline" onClick={() => go("invoices")}>View invoices</button></div>
            {(current.changes || []).length > 0 && <div className="stack"><h3>Scheduled changes</h3>{current.changes.map((change: any) => <p key={change.id || change.effectiveOn}><b>{pretty(change.plan || change.toPlan || "Change")}</b><br /><span className="muted">{day(change.effectiveOn)} · {change.reason}</span></p>)}</div>}
          </>}</aside></div>
      </>;
    }}</Gate></>;
}
function Invoices({ notify, session, go }: { notify: Notify; session: Session; go: Go }) {
  const list = useUrlList(["status", "page", "sort", "order"]);
  const page = Number(list.values.page || 1);
  const [picked, setPicked] = useState(0);
  const state = useQuery(list.ready ? `/api/invoices?page=${page}&pageSize=10&status=${list.values.status}&sort=${list.values.sort}&order=${list.values.order}` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  const sortKeys = ["name", "", "amount", "", "", "status"];
  async function act(id: string, path: string, body?: unknown) {
    try { await api(`/api/invoices/${id}/${path}`, { method: "POST", body: body || {} }); notify("Invoice updated from the payment record."); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not update invoice"); }
  }
  return <><Head code="19 / 24" title="Monthly payments and overdue accounts" sub="Track monthly agency fees, invoices and payment collection. Property seekers are not charged."><button className="btn gold" onClick={() => downloadCsv("invoices").catch((error) => notify(error.message))}><Icons.Download size={16} /> Export invoices</button></Head>
    <Note>Agency subscription fees only. Property seekers are not charged. Payment status comes from the stored payment record.</Note>
    <div className="filters"><Select value={list.values.status} set={(value) => list.setValue("status", value)} options={["", "PAID", "UNPAID", "PARTIALLY_PAID", "OVERDUE", "VOID", "REFUNDED"]} labels={["All statuses", "Paid", "Unpaid", "Partially paid", "Overdue", "Void", "Refunded"]} />{list.values.status && <button className="btn ghost sm" onClick={list.clear}>Clear filters</button>}</div>
    <Gate state={view}>{(data) => {
      const rows = data.data || [];
      const current = rows[picked] || rows[0];
      const summary = data.summary || {};
      const count = (name: string) => rows.filter((row: any) => row.status === name).length;
      const outstanding = summary.outstanding
        ? money(summary.outstanding.amount, summary.outstanding.currency)
        : summary.mixed
          ? "Mixed currencies"
          : sameCurrency(rows, (row) => Math.max(0, row.amount - row.amountPaid)) || "—";
      const failed = summary.failed ?? rows.reduce((sum: number, row: any) => sum + (row.attempts || []).filter((attempt: any) => attempt.status === "FAILED").length, 0);
      return <>
        <Metrics><Stat icon="CircleCheck" title="Paid invoices" value={`${summary.paid ?? count("PAID")} / ${data.total}`} note="All matching invoices" tone="green" /><Stat icon="Clock" title="Overdue" value={summary.overdue ?? count("OVERDUE")} note="Still unpaid after the due date" tone="red" /><Stat icon="Coins" title="Outstanding" value={outstanding} note="All matching invoices" tone="purple" /><Stat icon="TriangleAlert" title="Failed attempts" value={failed} note="All matching invoices" tone="orange" /></Metrics>
        <div className="split"><div><Table active={picked} empty="No invoices match. Clear filters" sort={sortKeys.includes(list.values.sort) ? { index: sortKeys.indexOf(list.values.sort), dir: list.values.order === "asc" ? "asc" : "desc" } : null} onSort={(index) => { const key = sortKeys[index]; if (!key) return; list.setValue("order", list.values.sort === key && list.values.order !== "asc" ? "asc" : "desc"); list.setValue("sort", key); }} columns={["Invoice / agency", "Month", "Amount", "Paid", "Outstanding", "Status"]} rows={rows.map((row: any) => [<span key={row.id} className="stack-name"><b>{row.number}</b><small>{row.agency.name}</small></span>, row.billingMonth, money(row.amount, row.currency), money(row.amountPaid, row.currency), money(Math.max(0, row.amount - row.amountPaid), row.currency), <Badge key="s" status={row.status}>{pretty(row.status)}</Badge>])} onRow={setPicked} /><Pager data={data} page={page} setPage={(value) => list.setValue("page", String(value))} /></div>
          <aside className="card rail">{current ? <>
            <div className="panel-head"><Avatar name={current.agency.name} /><div><h2>{current.agency.name}</h2><p className="muted">{current.number} · {current.agency.country || current.agency.city}</p></div><Badge status={current.status}>{pretty(current.status)}</Badge></div>
            <div className="kv"><span>Billing month</span><b>{current.billingMonth}</b><span>Amount</span><b>{money(current.amount, current.currency)}</b><span>Paid</span><b>{money(current.amountPaid, current.currency)}</b><span>Outstanding</span><b>{money(Math.max(0, current.amount - current.amountPaid), current.currency)}</b><span>Due</span><b>{day(current.dueDate)}</b><span>Plan</span><b>{pretty(current.agency.plan)}</b></div>
            <h3>Payment attempts</h3>{(current.attempts || []).length ? current.attempts.map((attempt: any) => <p key={attempt.id}><Badge status={attempt.status}>{pretty(attempt.status)}</Badge> {money(attempt.amount, current.currency)} · {attempt.providerRef}{attempt.failureReason ? ` · ${attempt.failureReason}` : ""}</p>) : <p className="muted">No payment attempt is stored on this invoice.</p>}
            <div className="inline-actions">{session.user.financeAccess && current.status !== "PAID" && <button className="btn gold" onClick={() => act(current.id, "payments", { providerRef: `pay_${Date.now()}`, status: "SUCCESS", amount: Math.max(0, current.amount - current.amountPaid) })}>Record payment</button>}<button className="btn outline" onClick={() => act(current.id, "remind")}>Prepare reminder</button><button className="btn outline" onClick={() => go("agency", current.agency.id)}>View agency</button></div>
          </> : <div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><small>No invoices match this filter.</small></div>}</aside></div>
      </>;
    }}</Gate></>;
}

function Tickets({ notify, session, go }: { notify: (s: string) => void; session: Session; go: Go }) {
  const filters = useUrlList(["q", "status", "category", "page"]);
  const page = Number(filters.values.page || 1);
  const [current, setCurrent] = useState("");
  const [composer, setComposer] = useState("reply");
  const [showForm, setShowForm] = useState(false);
  const [ticketForm, setTicketForm] = useState({ subject: "", category: "GENERAL", body: "" });
  const list = useQuery(filters.ready ? `/api/tickets?page=${page}&pageSize=20&status=${filters.values.status}&category=${filters.values.category}&q=${encodeURIComponent(filters.values.q)}` : null);
  const detail = useQuery(current ? `/api/tickets/${current}` : null);
  const [body, setBody] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(path: string, text: string) {
    try { await api(`/api/tickets/${current}/${path}`, { method: "POST", body: { body: text } }); notify(path === "notes" ? "Internal note saved. It is not sent to the customer." : "Reply saved."); detail.reload(); list.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not save"); }
  }
  async function createTicket() {
    if (requiredText(ticketForm.subject, "Subject") || requiredText(ticketForm.body, "Message", 3)) { notify("Subject and message are required."); return; }
    setBusy(true);
    try {
      const row = await api("/api/tickets", { method: "POST", body: { ...ticketForm, requesterType: "AGENCY", priority: "NORMAL" } });
      notify("Support ticket opened.");
      setShowForm(false);
      setTicketForm({ subject: "", category: "GENERAL", body: "" });
      setCurrent(row.id);
      list.reload();
    } catch (error) { notify(error instanceof Error ? error.message : "Could not open the ticket"); }
    finally { setBusy(false); }
  }
  const rows = list.data?.data || [];
  const summary = list.data?.summary || {};
  const open = summary.open ?? 0;
  const waiting = summary.waiting ?? 0;
  const technical = summary.technical ?? 0;
  const high = summary.high ?? 0;
  const categories = ["", "GENERAL", "BILLING", "LISTING", "TECHNICAL", "ACCOUNT"];
  const ticketLoading = !filters.ready || list.loading;
  return <><Head code="20 / 24" title="Support" sub={session.user.role === "MAINTENANCE" ? "Technical cases only. Internal notes stay off the customer thread." : "Support agencies and free users, with clear ownership and case history."}><button className="btn gold" onClick={() => setShowForm((open) => !open)}><Icons.Plus size={16} /> New ticket</button></Head>
    {showForm && <section className="card panel stack"><h2>Open a support ticket</h2><div className="field-grid"><Field label="Subject" required><input value={ticketForm.subject} placeholder="Video still processing" onChange={(event) => setTicketForm({ ...ticketForm, subject: event.target.value })} /></Field><Field label="Category" required><Select value={ticketForm.category} set={(value) => setTicketForm({ ...ticketForm, category: value })} options={["GENERAL", "BILLING", "LISTING", "TECHNICAL", "ACCOUNT"]} /></Field></div><Field label="Message" required><textarea value={ticketForm.body} placeholder="What needs help?" onChange={(event) => setTicketForm({ ...ticketForm, body: event.target.value })} /></Field><button className="btn gold" disabled={busy} onClick={createTicket}>{busy ? "Opening…" : "Open ticket"}</button></section>}
    <Metrics><Stat icon="MessageSquareText" title="Open" value={open} note={`${list.data?.total ?? "—"} tickets`} /><Stat icon="Clock" title="Awaiting customer" value={waiting} note="Waiting on a reply" tone="orange" /><Stat icon="Wrench" title="Technical" value={technical} note="Category or subject" tone="purple" /><Stat icon="TriangleAlert" title="High priority" value={high} note="Needs attention" tone="red" /></Metrics>
    <div className="filters"><input aria-label="Search tickets" value={filters.values.q} placeholder="Search ticket, agency or person" onChange={(event) => filters.setValue("q", event.target.value)} /><Select value={filters.values.category} set={(value) => filters.setValue("category", value)} options={categories} labels={categories.map((item) => item || "All categories")} />{(filters.values.q || filters.values.category || filters.values.status) && <button className="btn ghost sm" onClick={filters.clear}>Clear filters</button>}</div>
    <div className="tabs">{[["", "All tickets"], ["OPEN", "Open"], ["ASSIGNED", "Assigned"], ["AWAITING_CUSTOMER", "Waiting"], ["RESOLVED", "Resolved"]].map(([item, label]) => <button key={label} className={filters.values.status === item ? "selected" : ""} onClick={() => filters.setValue("status", item)}>{label}</button>)}</div>
    <div className="list-layout"><section className="card list">{rows.map((row: any) => <button key={row.id} className={current === row.id ? "selected-item list-row compact" : "list-row compact"} onClick={() => setCurrent(row.id)}><Avatar name={row.agency?.name || row.user?.name} /><div><b>{row.number} · {row.subject}</b><small>{row.agency?.name || row.user?.name || "User"} · {row.category} · {row.assignee?.name || "Unassigned"}</small></div><Badge status={row.status}>{pretty(row.status)}</Badge></button>)}{ticketLoading && <p>Loading records…</p>}{list.error && <div className="error-box">{list.error}</div>}{!ticketLoading && !rows.length && <div className="empty">No tickets in this view.</div>}</section>
      <section className="card panel">{detail.data ? <>
        <div className="panel-head"><div><h2>{detail.data.number} — {detail.data.subject}</h2><p className="muted">{detail.data.agency?.name || detail.data.freeUser?.name || "User"} · {detail.data.category} · {detail.data.assignee?.name || "Unassigned"}</p></div><span className="inline-actions"><Badge status={detail.data.status}>{pretty(detail.data.status)}</Badge><Badge status={detail.data.priority}>{pretty(detail.data.priority)}</Badge></span></div>
        <div className="thread">{detail.data.messages.map((message: any) => <div className="bubble" key={message.id}><b>{message.authorName}</b> <small>{when(message.createdAt)}</small><p>{message.body}</p></div>)}{(detail.data.notes || []).map((item: any) => <div className="bubble internal" key={item.id}><b>{item.authorName}</b> <small>Internal note — not visible to the customer · {when(item.createdAt)}</small><p>{item.body}</p></div>)}</div>
        <div className="tabs"><button className={composer === "reply" ? "selected" : ""} onClick={() => setComposer("reply")}>Customer reply</button>{session.user.kind === "staff" && <button className={composer === "note" ? "selected" : ""} onClick={() => setComposer("note")}>Internal note</button>}</div>
        {composer === "reply" ? <div className="stack"><textarea value={body} placeholder="Reply the customer will see" onChange={(event) => setBody(event.target.value)} /><button className="btn gold" disabled={!body.trim()} onClick={() => send("messages", body)}>Send reply</button></div> : <div className="stack"><textarea value={note} placeholder="Internal note. This is not sent to the customer." onChange={(event) => setNote(event.target.value)} /><button className="btn outline" disabled={!note.trim()} onClick={() => send("notes", note)}>Save internal note</button></div>}
        <div className="inline-actions">{detail.data.agency?.id && <button className="btn outline" onClick={() => go("agency", detail.data.agency.id)}>View agency</button>}<button className="btn outline" onClick={() => go("health")}>Open platform health</button></div>
      </> : <div className="empty"><span className="empty-ico"><Icons.LifeBuoy size={24} /></span><b>Select a ticket</b><small>Internal notes stay off the customer thread.</small></div>}</section></div>
    <Pager data={list.data} page={page} setPage={(value) => filters.setValue("page", String(value))} />
    <Note>Internal notes are separate from customer replies. Technical staff only see the cases their role allows.</Note></>;
}

function Staff({ notify, session }: { notify: Notify; session: Session }) {
  const [includeDisabled, setIncludeDisabled] = useState(false);
  const state = useQuery(`/api/staff${includeDisabled ? "?includeDisabled=1" : ""}`);
  const [auditPage, setAuditPage] = useState(1);
  const audit = useQuery(`/api/platform/audit?page=${auditPage}&pageSize=10`);
  const blank = { name: "", email: "", role: "ADMIN_SUPPORT", password: "", financeAccess: false };
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [confirmAdmin, setConfirmAdmin] = useState(false);
  const [created, setCreated] = useState<any>(null);
  const [pendingRevoke, setPendingRevoke] = useState<any>(null);
  const [issuedCodes, setIssuedCodes] = useState<{ email: string; name: string; twoFactorCode: string }[]>([]);
  useEffect(() => {
    if (state.data?.issuedCodes?.length) setIssuedCodes(state.data.issuedCodes);
  }, [state.data]);
  function problems() {
    const next = {
      name: requiredText(form.name, "Name"),
      email: emailError(form.email),
      password: form.password.length >= 8 ? "" : "Password must be at least 8 characters.",
      role: form.role ? "" : "Role is required.",
    };
    setErrors(next);
    return Object.values(next).some(Boolean);
  }
  async function create() {
    if (problems()) return;
    if (form.role === "SUPER_ADMIN" && !confirmAdmin) { setConfirmAdmin(true); return; }
    setBusy(true);
    try {
      const row = await api("/api/staff", { method: "POST", body: form });
      setCreated(row);
      setForm(blank);
      setConfirmAdmin(false);
      notify("Staff account created.");
      state.reload();
    } catch (error) { notify(error instanceof Error ? error.message : "Could not create staff"); }
    finally { setBusy(false); }
  }
  async function revoke(id: string) {
    setBusy(true);
    try { await api(`/api/staff/${id}/revoke-sessions`, { method: "POST", body: {} }); notify("Sessions revoked."); setPendingRevoke(null); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not revoke sessions"); }
    finally { setBusy(false); }
  }
  async function twoFactor(row: any) {
    const result = await api(`/api/staff/${row.id}`, { method: "PATCH", body: { twoFactor: !row.twoFactor } });
    if (result.twoFactorCode) setCreated({ email: row.email, twoFactorCode: result.twoFactorCode });
    else notify("Two-factor turned off.");
    state.reload();
  }
  async function retireTests() {
    setBusy(true);
    try {
      const result = await api("/api/staff/test-records/retire", { method: "POST", body: {} });
      notify(`Archived ${result.agencies.length} test agencies and disabled ${result.staff.length} test staff accounts.`);
      state.reload();
    } catch (error) { notify(error instanceof Error ? error.message : "Could not retire test records"); }
    finally { setBusy(false); }
  }
  return <><Head code="21 / 24" title="Staff and access" sub="Three roles. Only a super admin can create staff, grant finance access, or suspend agencies. Sensitive actions are audited.">
    {session.user.role === "SUPER_ADMIN" && <button className="btn outline" disabled={busy} onClick={retireTests}>Archive test accounts</button>}
  </Head>
    <Gate state={state}>{(payload) => { const rows = Array.isArray(payload) ? payload : payload.data || []; return <Metrics><Stat icon="UserCog" title="Staff accounts" value={rows.length} note={includeDisabled ? "Including disabled" : "Active directory"} /><Stat icon="Shield" title="Two-factor on" value={rows.filter((row: any) => row.twoFactor).length} note="Required for every staff account" tone="green" /><Stat icon="KeyRound" title="Open sessions" value={rows.reduce((sum: number, row: any) => sum + Number(row.openSessions || 0), 0)} note="Can be revoked" tone="orange" /><Stat icon="Coins" title="Finance access" value={rows.filter((row: any) => row.financeAccess).length} note="Super admin only" tone="purple" /></Metrics>; }}</Gate>
    {session.user.role === "SUPER_ADMIN" && <section className="card panel stack"><h2>Add a staff account</h2><div className="field-grid">
      <Field label="Name" required error={errors.name}><input value={form.name} placeholder="Lina Rahman" onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
      <Field label="Email" required error={errors.email}><input value={form.email} placeholder="lina@placein.com" onChange={(event) => setForm({ ...form, email: event.target.value })} /></Field>
      <Field label="Temporary password" required error={errors.password}><input type="password" value={form.password} placeholder="At least 8 characters" onChange={(event) => setForm({ ...form, password: event.target.value })} /></Field>
      <Field label="Role" required error={errors.role}><Select value={form.role} set={(role) => setForm({ ...form, role })} options={["ADMIN_SUPPORT", "MAINTENANCE", "SUPER_ADMIN"]} /></Field>
    </div><button className="btn gold" disabled={busy} onClick={create}>{busy ? "Creating…" : "Create staff"}</button></section>}
    <label className="muted"><input type="checkbox" checked={includeDisabled} onChange={(event) => setIncludeDisabled(event.target.checked)} /> Show disabled accounts</label>
    <Gate state={state}>{(payload) => { const rows = Array.isArray(payload) ? payload : payload.data || []; return <div className="split"><div><Table empty="No staff accounts" columns={["Person", "Role", "Finance", "2FA", "Sessions", "Last login"]} rows={rows.map((row: any) => [<Who key={row.id} name={row.name} sub={row.email} />, pretty(row.role), row.financeAccess ? "Yes" : "No", <Badge key="f" status={row.twoFactor ? "ACTIVE" : "PENDING"}>{row.twoFactor ? "On" : "Off"}</Badge>, row.openSessions, when(row.lastLoginAt)])} /></div>
      <aside className="card rail"><h2>Account actions</h2><p className="muted">Revoke asks for confirmation. Turning two-factor on shows a one-time code. Staff sign-in codes are required.</p>{rows.map((row: any) => <div className="list-row pair" key={row.id}><Who name={row.name} sub={pretty(row.role)} /><span className="inline-actions"><button className="btn outline sm" aria-label={`Revoke sessions for ${row.name}`} onClick={() => setPendingRevoke(row)}>Revoke</button>{session.user.role === "SUPER_ADMIN" && <button className="btn outline sm" aria-label={`${row.twoFactor ? "Turn off" : "Turn on"} two-factor for ${row.name}`} onClick={() => twoFactor(row).catch((error) => notify(error.message))}>{row.twoFactor ? "2FA off" : "2FA on"}</button>}</span></div>)}</aside></div>; }}</Gate>
    <section className="card panel"><h2>Audit history</h2><Gate state={audit}>{(data) => <><Table columns={["When", "Actor", "Action", "Detail"]} rows={data.data.map((row: any) => [when(row.createdAt), `${row.actorName} (${pretty(row.actorRole)})`, pretty(row.action), row.detail])} /><Pager data={data} page={auditPage} setPage={setAuditPage} /></>}</Gate></section>
    {confirmAdmin && <ConfirmDialog title="Create a super admin?" body="This account can suspend agencies, archive records and create other admins." confirmLabel="Create super admin" danger busy={busy} onCancel={() => setConfirmAdmin(false)} onConfirm={create} />}
    {created?.twoFactorCode && <ConfirmDialog title="Save the two-factor code" body={`${created.email} was created with two-factor authentication. This code is shown once: ${created.twoFactorCode}`} confirmLabel="I have saved the code" onCancel={() => setCreated(null)} onConfirm={() => setCreated(null)} />}
    {pendingRevoke && <ConfirmDialog title={`Revoke sessions for ${pendingRevoke.name}?`} body="They will need to sign in again." confirmLabel="Revoke sessions" danger busy={busy} onCancel={() => setPendingRevoke(null)} onConfirm={() => revoke(pendingRevoke.id)} />}
    {issuedCodes.length > 0 && <div className="modal-scrim"><div className="modal card panel stack" role="dialog" aria-labelledby="staff-codes-title"><h2 id="staff-codes-title">Save these sign-in codes</h2><p>Each code is shown once. The person needs it the next time they sign in.</p>{issuedCodes.map((row) => <div className="list-row" key={row.email}><b>{row.name}</b><span>{row.email}</span><code>{row.twoFactorCode}</code></div>)}<button className="btn gold" onClick={() => setIssuedCodes([])}>I have saved these codes</button></div></div>}
  </>;
}
function Audit(props: { notify: Notify; session: Session }) { return <Staff {...props} />; }

function AgencySettings({ notify, setDirty }: { notify: Notify; setDirty?: (value: boolean) => void }) {
  const state = useQuery("/api/auth/me");
  const agency = useQuery(state.data?.agencyId ? `/api/agencies/${state.data.agencyId}` : null);
  const [form, setForm] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const saved = useRef("");
  useEffect(() => {
    if (agency.data && !form) {
      const next = { name: agency.data.name, email: agency.data.email, phone: agency.data.phone, description: agency.data.description || "", city: agency.data.city, address: agency.data.address, ...agency.data.settings };
      setForm(next);
      saved.current = JSON.stringify(next);
    }
  }, [agency.data, form]);
  const dirty = Boolean(form && saved.current && JSON.stringify(form) !== saved.current);
  useEffect(() => { setDirty?.(dirty); return () => setDirty?.(false); }, [dirty]);
  async function save() {
    const email = emailError(form.email);
    const phone = phoneError(form.phone, agency.data?.countryCode);
    if (requiredText(form.name, "Name") || email || phone) { notify(email || phone || "Name is required."); return; }
    setBusy(true);
    try { await api(`/api/agencies/${agency.data.id}`, { method: "PATCH", body: form }); saved.current = JSON.stringify(form); setDirty?.(false); notify("Agency settings saved."); agency.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not save"); }
    finally { setBusy(false); }
  }
  return <><Head code="16 / 22" title="Agency settings" sub="Manage your agency profile, defaults and preferences." />
    <Gate state={agency}>{(row) => form && <div className="settings-layout"><section className="card panel stack"><h2>Agency profile</h2>{dirty && <div className="banner">You have unsaved changes.</div>}<div className="field-grid"><Field label="Name" required><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field><Field label="Email" required><input value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></Field><Field label="Phone" required><input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></Field><label>City<input value={form.city || ""} onChange={(event) => setForm({ ...form, city: event.target.value })} /></label><label>Timezone<select value={form.timezone || "Asia/Kuala_Lumpur"} onChange={(event) => setForm({ ...form, timezone: event.target.value })}><option>Asia/Kuala_Lumpur</option><option>Asia/Singapore</option><option>Asia/Jakarta</option><option>Asia/Bangkok</option><option>UTC</option></select></label><label>Currency<input value={form.currency || ""} onChange={(event) => setForm({ ...form, currency: event.target.value })} /></label><label>Reminder hours<input type="number" min="1" value={form.reminderHours ?? 2} onChange={(event) => setForm({ ...form, reminderHours: event.target.value })} /></label><label className="full">Address<input value={form.address || ""} onChange={(event) => setForm({ ...form, address: event.target.value })} /></label></div><label>Description<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label><label>Agency logo<input type="file" accept="image/*" onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; try { const uploaded = await uploadFile(file); setForm((current: any) => ({ ...current, logoUrl: uploaded.url })); } catch (error) { notify(error instanceof Error ? error.message : "Logo upload failed"); } }} />{form.logoUrl ? <img className="agency-logo" src={form.logoUrl} alt="Agency logo" /> : null}</label><button className="btn gold" disabled={busy || !dirty} onClick={save}>{busy ? "Saving…" : "Save settings"}</button>{row.financeHidden ? <p className="muted">Subscription invoices are hidden for this login.</p> : <p className="muted">This agency sees only its own records. Head office keeps the billing ledger.</p>}</section>
      <section className="card panel stack"><h2>Preferences</h2>{([["requireApproval", "Require manager approval before publishing", "Listings and reels must be approved by a manager."], ["enforceImageQuality", "Enforce photo quality", "Photos must meet 1600×1200 before they can be published."], ["notifyEnquiries", "New enquiries", "Get notified when someone enquires about a property."], ["notifyAppointments", "Appointment bookings", "Get notified about new and updated appointments."], ["notifyTeam", "Team activity", "Get notified about key team actions."], ["twoFactorRequired", "Two-factor authentication", "Add an extra check when the team signs in."]] as const).map(([key, label, help]) => <button key={key} className="toggle-row" onClick={() => setForm({ ...form, [key]: !form[key] })}><span>{label}<small>{help}</small></span><i className={form[key] ? "on" : ""}><b /></i></button>)}</section></div>}</Gate></>;
}
function PlatformSettings({ notify, session, go, setDirty }: { notify: Notify; session: Session; go: Go; setDirty?: (value: boolean) => void }) {
  const state = useQuery("/api/platform/settings");
  const [tab, setTab] = useState("Media quality");
  const [reason, setReason] = useState("");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [video, setVideo] = useState("");
  const [twoFactor, setTwoFactor] = useState(false);
  const [busy, setBusy] = useState(false);
  const [issuedCodes, setIssuedCodes] = useState<{ email: string; name: string; twoFactorCode: string }[]>([]);
  const baseline = useRef("");
  useEffect(() => {
    if (!state.data) return;
    const next = { width: String(state.data.mediaMinWidth ?? ""), height: String(state.data.mediaMinHeight ?? ""), video: String(state.data.maxVideoMb ?? ""), twoFactor: Boolean(state.data.staffTwoFactorRequired) };
    setWidth(next.width); setHeight(next.height); setVideo(next.video); setTwoFactor(next.twoFactor);
    baseline.current = JSON.stringify(next);
    setReason("");
    if (state.data.issuedCodes?.length) setIssuedCodes(state.data.issuedCodes);
  }, [state.data]);
  const dirty = Boolean(baseline.current) && (JSON.stringify({ width, height, video, twoFactor }) !== baseline.current || reason.trim().length > 0);
  useEffect(() => { setDirty?.(dirty); return () => setDirty?.(false); }, [dirty]);
  async function save(extra?: { staffTwoFactorRequired?: boolean }) {
    if (reason.trim().length < 3) { notify("Add a reason before saving settings."); return; }
    const sizes: [string, string][] = [[width, "Minimum width"], [height, "Minimum height"], [video, "Maximum video size"]];
    const badSize = sizes.find(([value]) => !/^\d+$/.test(value.trim()) || Number(value) <= 0);
    if (badSize) { notify(`${badSize[1]} must be a whole number greater than zero.`); return; }
    setBusy(true);
    try {
      const saved = await api("/api/platform/settings", { method: "PATCH", body: { mediaMinWidth: Number(width), mediaMinHeight: Number(height), maxVideoMb: Number(video), ...(extra ? { staffTwoFactorRequired: extra.staffTwoFactorRequired } : {}), reason, effectiveOn: new Date().toISOString().slice(0, 10) } });
      if (saved.issuedCodes?.length) setIssuedCodes(saved.issuedCodes);
      notify(extra?.staffTwoFactorRequired === false ? "Staff sign-in codes are no longer required." : "Settings saved. Existing content stays published.");
      state.reload();
    } catch (error) { notify(error instanceof Error ? error.message : "Could not save"); }
    finally { setBusy(false); }
  }
  return <><Head code="22 / 24" title="Platform settings" sub="Configure localisation, media standards and platform rules. Policy changes do not remove existing content." />
    {session.user.role === "SUPER_ADMIN" && <div className="banner">Super admin access. Billing rules stay hidden from roles without finance access.</div>}
    <Tabs items={["General", "Media quality", "Privacy", "Billing", "Integrations"]} value={tab} onChange={setTab} />
    <Gate state={state}>{(row) => <div className="settings-layout"><div>
      {tab === "General" && <section className="card panel"><h2>Localisation</h2><div className="kv"><span>Reporting currency</span><b>{row.reportingCurrency}</b><span>Effective</span><b>{day(row.effectiveOn)}</b><span>Updated</span><b>{when(row.updatedAt)}</b><span>Privacy version</span><b>{row.privacyPolicyVersion}</b></div>{row.fxRates && <div className="kv">{Object.entries(row.fxRates).flatMap(([code, rate]) => [<span key={code}>{code}</span>, <b key={`${code}-rate`}>{String(rate)}</b>])}</div>}</section>}
      {tab === "Media quality" && <section className="card panel stack"><h2>Listing photos</h2>{dirty && <div className="banner">You have unsaved changes.</div>}<p className="muted">Resolution is checked after crop. Do not stretch or upscale low-quality originals.</p><div className="field-grid"><label>Minimum width (px)<input value={width} onChange={(event) => setWidth(event.target.value)} /></label><label>Minimum height (px)<input value={height} onChange={(event) => setHeight(event.target.value)} /></label><label>Maximum video (MB)<input value={video} onChange={(event) => setVideo(event.target.value)} /></label></div><Note>A hard fail keeps the draft and asks the agency to replace the file. It does not delete existing published content.</Note><label>Reason for change <abbr className="req" title="Required">*</abbr><textarea value={reason} placeholder="Why is this standard changing?" onChange={(event) => setReason(event.target.value)} /></label><button className="btn gold" disabled={busy} onClick={() => save()}>{busy ? "Saving…" : "Save with effective date"}</button></section>}
      {tab === "Privacy" && <section className="card panel stack"><h2>Privacy and security</h2><div className="kv"><span>Policy version</span><b>{row.privacyPolicyVersion}</b><span>Staff 2FA</span><b>{row.staffTwoFactorRequired ? "Required for every staff account" : "Per account"}</b><span>Inactivity</span><b>Sign-in ends after 30 minutes idle</b><span>Private messages</span><b>Not stored in reporting views</b></div>{session.user.role === "SUPER_ADMIN" && <><label>Reason <abbr className="req" title="Required">*</abbr><textarea value={reason} placeholder="Why is this security rule changing?" onChange={(event) => setReason(event.target.value)} /></label><button className="btn gold" disabled={busy} onClick={() => save({ staffTwoFactorRequired: !row.staffTwoFactorRequired })}>{row.staffTwoFactorRequired ? "Stop requiring a sign-in code" : "Require a sign-in code for every staff account"}</button></>}<button className="btn outline" onClick={() => go("staff")}>Manage staff access</button></section>}
      {tab === "Billing" && <section className="card panel">{row.billingRules ? <><h2>Billing rules</h2><div className="kv">{Object.entries(row.billingRules).flatMap(([key, value]) => [<span key={key}>{pretty(key)}</span>, <b key={`${key}-v`}>{String(value)}</b>])}</div></> : <div className="banner">Billing rules are hidden for {pretty(session.user.role)}.</div>}<button className="btn outline" onClick={() => go("subscriptions")}>Open subscriptions</button></section>}
      {tab === "Integrations" && <section className="card panel"><h2>Integrations</h2>{Object.entries(row.integrations || {}).filter(([key]) => key !== "staffTwoFactorRequired").map(([key, value]) => <div className="list-row" key={key}><b>{pretty(key)}</b><Badge status={String(value).includes("connect") && !String(value).includes("not") ? "ACTIVE" : "PENDING"}>{String(value)}</Badge></div>)}</section>}
    </div>
      <aside className="card rail"><h2>Current standard</h2><div className="kv"><span>Photos</span><b>{row.mediaMinWidth}×{row.mediaMinHeight}</b><span>Video</span><b>{row.maxVideoMb} MB</b><span>Currency</span><b>{row.reportingCurrency}</b></div><Note>Policy changes do not automatically remove existing content. Changes are recorded with the reason and the effective date.</Note></aside></div>}</Gate>
    {issuedCodes.length > 0 && <div className="modal-scrim"><div className="modal card panel stack" role="dialog" aria-labelledby="codes-title"><h2 id="codes-title">Save these sign-in codes</h2><p>Each code is shown once. The person needs it the next time they sign in.</p>{issuedCodes.map((row) => <div className="list-row" key={row.email}><b>{row.name}</b><span>{row.email}</span><code>{row.twoFactorCode}</code></div>)}<button className="btn gold" onClick={() => setIssuedCodes([])}>I have saved these codes</button></div></div>}</>;
}
function Notifications({ notify }: { notify: (s: string) => void }) {
  const templates = useQuery("/api/platform/templates");
  const announcements = useQuery("/api/platform/announcements?pageSize=10");
  const live = useQuery("/api/platform/notifications");
  const [tab, setTab] = useState("Templates");
  const [selected, setSelected] = useState<any>(null);
  const [draftTemplate, setDraftTemplate] = useState({ subject: "", body: "" });
  const [form, setForm] = useState({ title: "", body: "", channel: "EMAIL", audience: "" });
  const [preview, setPreview] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [pendingSend, setPendingSend] = useState<any>(null);
  function choose(row: any) { setSelected(row); setDraftTemplate({ subject: row.subject, body: row.body }); }
  async function saveTemplate() {
    if (!selected) return;
    await api(`/api/platform/templates/${selected.id}`, { method: "PATCH", body: draftTemplate });
    notify("Template saved.");
    templates.reload();
  }
  async function draft() {
    if (requiredText(form.title, "Title") || requiredText(form.body, "Message", 3) || requiredText(form.audience, "Audience")) { notify("Title, message and audience are required."); return; }
    setBusy(true);
    try {
      const row = await api("/api/platform/announcements", { method: "POST", body: form });
      setPreview(row.preview);
      notify("Preview ready. Nothing has been sent.");
      announcements.reload();
    } finally { setBusy(false); }
  }
  async function send(id: string) {
    setBusy(true);
    try { await api(`/api/platform/announcements/${id}/send`, { method: "POST", body: {} }); notify("Announcement sent into the app inbox."); setPendingSend(null); announcements.reload(); live.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not send"); }
    finally { setBusy(false); }
  }
  const sent = announcements.data?.data || [];
  const delivered = sent.reduce((sum: number, row: any) => sum + Number(row.delivered || 0), 0);
  const failed = sent.reduce((sum: number, row: any) => sum + Number(row.failed || 0), 0);
  return <><Head code="23 / 24" title="Notifications and announcements" sub="Manage templates, audience preferences and message delivery. Preview a message before it is sent." />
    <Metrics><Stat icon="Send" title="Announcements" value={announcements.data?.total ?? "—"} note="Stored drafts and sends" /><Stat icon="CircleCheck" title="Delivered" value={delivered.toLocaleString()} note="Recorded deliveries" tone="green" /><Stat icon="TriangleAlert" title="Delivery failures" value={failed.toLocaleString()} note="Recorded failures" tone="red" /><Stat icon="FileText" title="Templates" value={templates.data?.length ?? "—"} note="Reusable messages" tone="purple" /></Metrics>
    <Note>Delivered means the provider accepted the message. PlaceIn does not track whether a person opened it.</Note>
    <Tabs items={["Templates", "Announcements", "App inbox", "Delivery log"]} value={tab} onChange={setTab} />
    {tab === "Templates" && <Gate state={templates}>{(rows) => <div className="split"><div><Table active={rows.findIndex((row: any) => row.id === selected?.id)} columns={["Template", "Channel", "Status", "Updated"]} rows={rows.map((row: any) => [row.subject, pretty(row.channel), <Badge key={row.id} status={row.enabled ? "ACTIVE" : "DRAFT"}>{row.enabled ? "Enabled" : "Off"}</Badge>, day(row.updatedAt)])} onRow={(index) => choose(rows[index])} /></div>
      <aside className="card rail">{selected ? <div className="stack"><h2>Edit template</h2><label>Title<input value={draftTemplate.subject} onChange={(event) => setDraftTemplate({ ...draftTemplate, subject: event.target.value })} /></label><label>Message<textarea value={draftTemplate.body} onChange={(event) => setDraftTemplate({ ...draftTemplate, body: event.target.value })} /></label><div className="phone"><small>PlaceIn · now</small><div className="card"><b>{draftTemplate.subject}</b><p>{draftTemplate.body}</p></div></div><button className="btn gold" onClick={() => saveTemplate().catch((error) => notify(error.message))}>Save template</button></div> : <div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><small>Select a template to edit the title, body and mobile preview.</small></div>}</aside></div>}</Gate>}
    {tab === "Announcements" && <section className="card panel stack"><h2>Announcement draft</h2><Field label="Title" required><input value={form.title} placeholder="Processing update" onChange={(event) => setForm({ ...form, title: event.target.value })} /></Field><Field label="Message" required><textarea value={form.body} placeholder="What should people know?" onChange={(event) => setForm({ ...form, body: event.target.value })} /></Field><div className="filters"><Select value={form.channel} set={(channel) => setForm({ ...form, channel })} options={["EMAIL", "PUSH", "IN_APP"]} /><input aria-label="Audience" value={form.audience} placeholder="All agencies" onChange={(event) => setForm({ ...form, audience: event.target.value })} /><button className="btn gold" disabled={busy} onClick={() => draft().catch((error) => notify(error.message))}>{busy ? "Working…" : "Preview message"}</button></div>{preview && <div className="notice"><b>{preview.subject}</b><p>{preview.body}</p><small>{preview.disclaimer}</small></div>}<Note>Review the announcement before sending. Eligible people still follow their own notification preferences.</Note></section>}
    {tab === "App inbox" && <Gate state={live}>{(rows) => <Table columns={["When", "Person", "Type", "Message", "Read"]} rows={(rows || []).map((row: any) => [when(row.createdAt), row.user?.name || "—", pretty(row.type), <span key={row.id} className="stack-name"><b>{row.title}</b><small>{row.body}</small></span>, row.readAt ? "Read" : "Unread"])} />}</Gate>}
    {tab === "Delivery log" && <Gate state={announcements}>{(data) => <Table columns={["Message", "Channel", "Audience", "Status", "Delivered", "Failed", ""]} rows={data.data.map((row: any) => [row.title, pretty(row.channel), row.audience, <Badge key={row.id} status={row.status}>{pretty(row.status)}</Badge>, row.delivered, row.failed, row.status === "SENT" ? "Sent" : <button key="s" className="btn outline sm" onClick={() => setPendingSend(row)}>Send</button>])} />}</Gate>}
    {pendingSend && <ConfirmDialog title={`Send “${pendingSend.title}”?`} body={`This goes to ${pendingSend.audience} by ${pretty(pendingSend.channel)}.`} confirmLabel="Send announcement" busy={busy} onCancel={() => setPendingSend(null)} onConfirm={() => send(pendingSend.id)} />}
  </>;
}
function Health({ notify }: { notify: (s: string) => void }) {
  const state = useQuery("/api/platform/health");
  const [openForm, setOpenForm] = useState(false);
  const [form, setForm] = useState({ service: "", severity: "HIGH", summary: "", symptom: "", impact: "" });
  const [busy, setBusy] = useState(false);
  async function create() {
    if (!form.service.trim() || !form.summary.trim() || !form.symptom.trim()) { notify("Service, summary and symptom are required."); return; }
    setBusy(true);
    try { await api("/api/platform/incidents", { method: "POST", body: form }); notify("Incident opened."); setOpenForm(false); setForm({ service: "", severity: "HIGH", summary: "", symptom: "", impact: "" }); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not open the incident"); }
    finally { setBusy(false); }
  }
  async function retry(id: string) {
    const result = await api(`/api/platform/uploads/${id}/retry`, { method: "POST", body: {} });
    notify(result.retried === false ? result.reason : "Retry queued.");
    state.reload();
  }
  return <><Head code="24 / 24" title="Platform health" sub="Monitor services, app stability, uploads and recovery."><button className="btn gold" onClick={() => setOpenForm((open) => !open)}><Icons.TriangleAlert size={16} /> Create incident</button></Head>
    {openForm && <section className="card panel stack"><h2>Open a technical incident</h2><div className="field-grid"><Field label="Service" required><input value={form.service} placeholder="Media processing" onChange={(event) => setForm({ ...form, service: event.target.value })} /></Field><Field label="Summary" required><input value={form.summary} placeholder="Queue delay" onChange={(event) => setForm({ ...form, summary: event.target.value })} /></Field><Field label="Severity" required><select value={form.severity} onChange={(event) => setForm({ ...form, severity: event.target.value })}><option>HIGH</option><option>MEDIUM</option><option>LOW</option></select></Field></div><Field label="Symptom" required><textarea value={form.symptom} placeholder="What is happening?" onChange={(event) => setForm({ ...form, symptom: event.target.value })} /></Field><button className="btn gold" disabled={busy} onClick={() => create()}>{busy ? "Opening…" : "Create incident"}</button></section>}
    <Gate state={state}>{(data) => {
      const incident = (data.incidents || []).find((row: any) => row.status !== "Resolved") || data.incidents?.[0];
      const failed = (data.uploads || []).filter((row: any) => row.status === "FAILED").length;
      const processing = (data.uploads || []).filter((row: any) => row.status === "PROCESSING").length;
      return <>
        <Metrics><Stat icon="CircleCheck" title="Service availability" value={`${data.availability}%`} note="From the service list" tone="green" /><Stat icon="TriangleAlert" title="App errors" value={data.appErrors} note="Recorded occurrences" tone="red" /><Stat icon="CloudUpload" title="Failed uploads" value={data.failedUploads} note="Current queue" tone="orange" /><Stat icon="HeartPulse" title="Open incidents" value={data.openIncidents} note="Not resolved" /></Metrics>
        {incident && <div className="banner">{incident.summary} — {incident.symptom}</div>}
        <div className="split"><section className="card panel"><h2>Service status</h2><Table columns={["Service", "Status", "Response / queue", "Updated"]} rows={data.services.map((row: any) => [row.name, <Badge key={row.id} status={row.status}>{pretty(row.status)}</Badge>, row.detail, when(row.updatedAt)])} /></section>
          <aside className="card panel incident">{incident ? <><h2>Active technical incident</h2><div className="panel-head"><b>{incident.reference} · {incident.summary}</b><span className="inline-actions"><Badge status={incident.status}>{pretty(incident.status)}</Badge><Badge status={incident.severity}>{pretty(incident.severity)}</Badge></span></div><div className="kv"><span>Assigned to</span><b>{incident.assignee || "—"}</b><span>Started</span><b>{when(incident.openedAt)}</b><span>Support ticket</span><b>{incident.ticketNumber || "—"}</b><span>Upload</span><b>{incident.uploadReference || "—"}</b><span>Symptom</span><b>{incident.symptom}</b><span>Impact</span><b>{incident.impact}</b></div></> : <div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><small>No open incident.</small></div>}</aside></div>
        <div className="grid three"><section className="card panel"><h2>Recent app errors</h2><Table columns={["Reference", "Platform", "Category", "Count"]} rows={data.errors.map((row: any) => [row.reference, `${row.platform} ${row.appVersion}`, row.category, row.occurrences])} /></section>
          <section className="card panel"><h2>Upload and processing</h2><p className="muted">{data.uploads.length} shown · {failed} failed · {processing} processing</p>{data.uploads.map((row: any) => <div className="list-row" key={row.id}><span className="stack-name"><b>{row.reference}</b><small>{row.detail}</small></span><Badge status={row.status}>{pretty(row.status)}</Badge>{row.progress > 0 && <span className="progress" style={{ width: 80 }}><i style={{ width: `${row.progress}%` }} /></span>}{row.retryEligible && <button className="btn outline sm" onClick={() => retry(row.id).catch((error) => notify(error.message))}>Retry</button>}</div>)}</section>
          <section className="card panel"><h2>Backups and recovery</h2>{data.backups.map((row: any) => <div className="list-row" key={row.id}><b>{row.label}</b><Badge status={row.ok ? "ACTIVE" : "FAILED"}>{row.value}</Badge></div>)}</section></div>
        <Note>{data.notice} Administrative actions are audited.</Note>
      </>;
    }}</Gate></>;
}
