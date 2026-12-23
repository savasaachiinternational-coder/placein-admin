"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icons } from "@/components/ui";
import { usePageTitle } from "@/hooks/use-page-title";
import { api, type SignIn } from "@/lib/api";
import { pretty, when } from "@/lib/format";
import { emailError, newPasswordError, requiredText } from "@/lib/validation";
import { AgencyRequestDialog } from "./agency-request-dialog";

export function Auth({ onSession, initialMode = "sign", expired = false, email: knownEmail = "" }: { onSession: (signIn: SignIn) => Promise<void>; initialMode?: "sign" | "recover" | "invite"; expired?: boolean; email?: string }) {
  const router = useRouter();
  const mode = initialMode;
  function setMode(next: "sign" | "recover" | "invite") {
    router.push(next === "recover" ? "/password-recovery" : next === "invite" ? "/accept-invitation" : "/sign-in");
  }
  const [email, setEmail] = useState(knownEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState<{ email: string; name: string; agencyName: string | null; role: string; expiresAt: string } | null>(null);
  const [token, setToken] = useState("");
  const [name, setName] = useState("");
  const authTitle = mode === "recover" ? "Reset password" : mode === "invite" ? "Accept invitation" : "Sign in";
  usePageTitle(`${authTitle} · PlaceIn`);
  useEffect(() => {
    const fromLink = new URLSearchParams(window.location.search).get("token");
    if (!fromLink) return;
    setToken(fromLink);
    if (mode !== "invite") return;
    let live = true;
    api("/api/auth/invitation", { method: "POST", body: { token: fromLink } })
      .then((row) => { if (live) { setInvite(row); setName((current) => current || row.name || ""); } })
      .catch((err: Error) => { if (live) setError(err.message); });
    return () => { live = false; };
  }, [mode]);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [requestOpen, setRequestOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  function checkFields() {
    const next: { email?: string; password?: string } = {};
    if (mode !== "invite") next.email = email.trim() ? emailError(email) && "Enter a valid email address." : "Enter your email.";
    if ((mode === "sign" || (mode === "recover" && token)) && !password) next.password = "Enter your password.";
    else if (mode === "recover" && token && newPasswordError(password)) next.password = newPasswordError(password);
    setFieldErrors(next);
    return !next.email && !next.password;
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setInfo("");
    if (busy || !checkFields()) return;
    setBusy(true);
    try {
      if (mode === "sign") {
        const result = await api("/api/auth/login", { method: "POST", body: { email, password } });
        await onSession(result);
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
        if (requiredText(name, "Name") || token.trim().length < 8 || newPasswordError(password)) { setError("Name, the invitation token and a password of at least 10 characters are required."); return; }
        await onSession(await api("/api/auth/accept-invite", { method: "POST", body: { token, name, password } }));
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Request failed"); }
    finally { setBusy(false); }
  }
  return <div className="auth-screen"><div className="auth-art" style={{ backgroundImage: "linear-gradient(160deg,rgba(11,15,46,0.82) 0%,rgba(16,20,64,0.9) 55%,rgba(11,15,46,0.97) 100%),url(https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1600&q=80)" }}><div className="logo"><span className="logo-mark"><Icons.MapPin size={20} /></span><b>Place<span>In</span></b></div><h1>{mode === "invite" ? `Join ${invite?.agencyName || "your team"}\non PlaceIn` : "One workspace.\nEvery property.\nYour whole team."}</h1><div>{mode !== "invite" && <><p className="feature-lead">Listings, reels, enquiries and teams — managed from one beautiful workspace.</p></>}{mode === "invite" && <><div className="feature"><Icons.House /><span><b>Work together</b>Access shared projects and listings</span></div><div className="feature"><Icons.Users /><span><b>Streamlined collaboration</b>Keep your team and clients aligned</span></div><div className="feature"><Icons.ChartNoAxesCombined /><span><b>Achieve more</b>Turn opportunities into results</span></div></>}</div></div>
    <form className="auth-form" noValidate onSubmit={submit}>{mode === "invite" && <small>YOU&apos;RE INVITED</small>}<h1>{mode === "sign" ? (expired ? "Sign in again" : "Sign in to PlaceIn") : mode === "recover" ? "Reset your password" : "Accept your invitation"}</h1>
      <p>{mode === "invite" ? "Check your details and choose a password to finish joining." : expired ? "Your sign-in ended to keep the account safe. Anything you had not saved is still here." : "Sign in with the same admin or agent account used in the PlaceIn app. Admin opens head office. Agent opens the agency workspace."}</p>
      <div aria-live="assertive">{error && <div className="error-box" role="alert">{error}</div>}</div>{info && <div className="notice" role="status">{info}</div>}
      {mode !== "invite" && <label>Email address<input type="email" value={email} autoComplete="email" aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? "auth-email-error" : undefined} onChange={(event) => { setEmail(event.target.value); setFieldErrors((current) => ({ ...current, email: "" })); }} />{fieldErrors.email && <small id="auth-email-error" className="field-error" role="alert">{fieldErrors.email}</small>}</label>}
      {mode === "invite" && invite && <div className="invite-info"><span>Invited email<b>{invite.email}</b></span><span>Agency<b>{invite.agencyName || "—"}</b></span><span>Role<b>{pretty(invite.role)}</b></span></div>}
      {mode === "invite" && <label>Full name<input value={name} onChange={(event) => setName(event.target.value)} /></label>}
      {(mode === "invite" || mode === "recover") && <label>Invitation or reset token<input value={token} placeholder="Paste the token from the email" onChange={(event) => setToken(event.target.value)} /></label>}
      <label>{mode === "recover" && !token ? "Account email is enough for the first step" : "Password"}<span className="password-field"><input type={showPassword ? "text" : "password"} value={password} autoComplete={mode === "sign" ? "current-password" : "new-password"} aria-invalid={Boolean(fieldErrors.password)} aria-describedby={fieldErrors.password ? "auth-password-error" : undefined} onChange={(event) => { setPassword(event.target.value); setFieldErrors((current) => ({ ...current, password: "" })); }} /><button type="button" className="password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((open) => !open)}>{showPassword ? <Icons.EyeOff size={18} /> : <Icons.Eye size={18} />}</button></span>{fieldErrors.password && <small id="auth-password-error" className="field-error" role="alert">{fieldErrors.password}</small>}</label>
      {mode === "invite" && invite && <div className="expiry"><Icons.Clock3 /><p>This invitation expires on {when(invite.expiresAt)}<small>If it expires, ask the agency owner for a new invite.</small></p></div>}
      <button className="btn gold" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "sign" ? "Sign in" : mode === "invite" ? "Accept invitation" : token ? "Update password" : "Send reset token"} <Icons.ArrowRight size={16} /></button>
      {mode === "sign" && !expired && <button className="btn outline" type="button" onClick={() => setRequestOpen(true)}>Request an agency</button>}
      {!expired && <div className="inline-actions"><button type="button" className="btn outline" onClick={() => setMode("sign")}>Sign in</button><button type="button" className="btn outline" onClick={() => setMode("recover")}>Password recovery</button><button type="button" className="btn outline" onClick={() => setMode("invite")}>Accept invitation</button></div>}
      <div className="demo-title">Connected to the PlaceIn app backend</div><p className="muted">A listing published here is the same listing the mobile app shows. Use a real admin or agent login.</p>
    </form>
    {requestOpen && <AgencyRequestDialog onClose={() => setRequestOpen(false)} />}
    </div>;
}
