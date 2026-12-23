"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Avatar, Icon, Icons } from "@/components/ui";
import { agencyNav, agencyOnlyViews, officeNav, staffMayView } from "@/config/navigation";
import { routeFor, type View, viewForPath } from "@/config/routes";
import { Auth } from "@/features/auth/auth";
import { useLeaveGuard } from "@/hooks/use-leave-guard";
import { queryCache } from "@/hooks/query-cache";
import { api, endSession, loadSession, SESSION_EXPIRED, startSession, type Session, type SignIn } from "@/lib/api";
import { pretty } from "@/lib/format";
import { ConsoleContext } from "./console-context";
import { CountrySelect } from "./country-select";

export function Console({ children }: { children: React.ReactNode }) {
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
  const [expired, setExpired] = useState(false);
  const [visit, setVisit] = useState(0);
  const { setDirty, isDirty, confirmLeave } = useLeaveGuard(pathname);
  const searchRef = useRef<HTMLInputElement>(null);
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
    const onExpired = () => setExpired(true);
    window.addEventListener(SESSION_EXPIRED, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED, onExpired);
  }, []);
  useEffect(() => {
    if (!session) return;
    const limit = 30 * 60 * 1000;
    let timer = window.setTimeout(() => { void leave("sign"); }, limit);
    const bump = () => { window.clearTimeout(timer); timer = window.setTimeout(() => { void leave("sign"); }, limit); };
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
  useEffect(() => {
    if (!query.trim() || !session) { setHits(null); return; }
    let live = true;
    const show = (next: any) => { if (live) setHits(next); };
    const timer = setTimeout(() => { api(`/api/platform/search?q=${encodeURIComponent(query)}`).then(show).catch(() => show(null)); }, 250);
    return () => { live = false; clearTimeout(timer); };
  }, [query, session]);
  async function enter(signIn: SignIn) {
    const next = await startSession(signIn);
    const samePerson = session?.user.id === next.user.id;
    queryCache.clear();
    setSession(next);
    setExpired(false);
    setNotice("");
    // After an expired sign-in, unsaved work stays on screen; otherwise the page reloads its data.
    if (!samePerson) setDirty(false);
    if (!samePerson || !isDirty()) setVisit((value) => value + 1);
    if (authPage) router.replace("/dashboard");
  }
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
    setDirty(false);
    setExpired(false);
    await endSession();
    queryCache.clear();
    router.push(mode === "recover" ? "/password-recovery" : mode === "invite" ? "/accept-invitation" : "/sign-in");
    setSession(null);
  }
  if (!ready) return null;
  if (!session || authPage) return <Auth key={authMode} initialMode={authMode} onSession={enter} />;
  const staff = session.user.kind === "staff";
  // "My agency" opens the signed-in owner's or manager's own agency record.
  const leads = ["OWNER", "MANAGER"].includes(session.user.role) && Boolean(session.user.agencyId);
  const unlinked = !staff && !session.user.agencyId;
  const nav = staff ? officeNav.filter((item) => staffMayView(session.user.role, item.view, session.user.financeAccess)) : agencyNav.filter((item) => (!("lead" in item) || leads) && !(unlinked && agencyOnlyViews.includes(item.view)));
  const hrefFor = (target: View) => routeFor(target, target === "agency" && !staff ? session.user.agencyId || "" : "");
  const countryQuery = country ? `country=${encodeURIComponent(country)}` : "";
  const roleNames: Record<string, string> = { SUPER_ADMIN: "Super admin", ADMIN_SUPPORT: "Admin support", MAINTENANCE: "Maintenance", OWNER: "Agency owner" };
  const roleLabel = roleNames[session.user.role] || pretty(session.user.role);
  return <>{expired && <Auth expired email={session.user.email} onSession={enter} />}<div hidden={expired} className={`app${navOpen ? " nav-open" : ""}`}><div className="scrim" onClick={() => setNavOpen(false)} /><aside className="sidebar"><div className="logo"><span className="logo-mark"><Icons.MapPin size={20} /></span><b>Place<span>In</span></b><em>{staff ? "HQ" : "Agency"}</em></div><nav>{nav.map((item) => <div key={item.label}>{"section" in item && item.section && <div className="section">{item.section}</div>}<Link href={hrefFor(item.view)} className={pathname === hrefFor(item.view) || (item.view !== "dashboard" && item.view !== "agency" && pathname.startsWith(`${hrefFor(item.view)}/`)) ? "active" : ""} onClick={(event) => { if (!confirmLeave()) { event.preventDefault(); return; } setNotice(""); setUndo(null); }}><Icon name={item.icon} /><span>{item.label}</span>{item.view === "health" && <i />}</Link></div>)}</nav>
    <div className="side-foot"><div className="side-user"><Avatar name={session.user.name} /><p><b>{session.user.name}</b><small>{roleLabel}</small></p><button title="Sign out" aria-label="Sign out" onClick={() => { if (confirmLeave()) void leave("sign"); }}><Icons.LogOut size={16} /></button></div></div></aside>
    <div className="workspace"><header className="topbar"><button className="icon-btn menu-btn" aria-label="Open navigation" onClick={() => setNavOpen(true)}><Icons.Menu /></button><div className="switcher"><Icons.Building2 size={16} /><b>{staff ? "Head Office" : session.user.agencyName || "Agency"}</b></div>
      {staff ? session.user.role !== "MAINTENANCE" && <CountrySelect value={country} setValue={setCountry} /> : <div className="country"><Icons.Globe2 size={15} /> Malaysia</div>}
      {session.user.role !== "MAINTENANCE" && <div className="head-search search-wrap"><Icons.Search size={16} /><input ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={staff ? "Search agencies, agents, properties…" : "Search properties, projects, people…"} /><kbd>⌘ K</kbd>{hits && <div className="search-pop">{([
        ["Agencies", hits.agencies, "agency"],
        ["Agents", hits.agents, "agent"],
        ["Properties", hits.properties, "property"],
        ["Users", hits.users, "user"],
      ] as [string, any[] | undefined, View][]).map(([label, rows, target]) => (rows || []).length ? <div key={label} className="search-group"><small>{label}</small>{(rows || []).map((hit: any) => <button key={hit.id} onClick={() => { go(target, hit.id); setQuery(""); setHits(null); }}><b>{hit.name || hit.title}</b><small>{hit.email || hit.reference || hit.code || hit.city || ""}</small></button>)}</div> : null)}{!hits.agencies?.length && !hits.agents?.length && !hits.properties?.length && !hits.users?.length && <div className="empty">No matches.</div>}</div>}</div>}
      <button className="icon-btn" title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} aria-label="Toggle theme" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? <Icons.Sun /> : <Icons.Moon />}</button>
      {session.user.role !== "MAINTENANCE" && <button className="icon-btn" title="Notifications" aria-label="Notifications" onClick={() => go(staff ? "notifications" : "appointments")}><Icons.Bell /></button>}
      <div className="profile-wrap"><button className="profile" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}><Avatar name={session.user.name} /><b>{session.user.name}<small>{roleLabel}</small></b><Icons.ChevronDown size={16} /></button>
        {menuOpen && <div className="menu-pop"><header><b>{session.user.name}</b><small>{session.user.email || roleLabel}</small></header>{!unlinked && <button onClick={() => go("settings")}><Icons.Settings size={16} /> Settings</button>}<button onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? <Icons.Sun size={16} /> : <Icons.Moon size={16} />} {theme === "dark" ? "Light mode" : "Dark mode"}</button><button className="danger-item" onClick={() => { if (confirmLeave()) void leave("sign"); }}><Icons.LogOut size={16} /> Sign out</button></div>}
      </div>
    </header><main>{notice && <div className="banner" role="status"><span>{notice}</span>{undo && <button type="button" className="btn outline sm" onClick={() => { const run = undo; setUndo(null); setNotice(""); run().then(() => setNotice("Change undone.")).catch((error: Error) => setNotice(error.message || "Could not undo")); }}>Undo</button>}</div>}<ConsoleContext.Provider key={visit} value={{ session, view, go, id: "", countryQuery, wizardStep, setWizardStep, notify, setDirty }}>{children}</ConsoleContext.Provider></main></div></div></>;
}
