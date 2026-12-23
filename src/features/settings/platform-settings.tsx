"use client";

import { useEffect, useRef, useState } from "react";
import { Head } from "@/components/shared/head";
import { Badge, Gate, Note, Tabs } from "@/components/ui";
import { useQuery } from "@/hooks/use-query";
import { api, type Session } from "@/lib/api";
import { day, pretty, when } from "@/lib/format";
import type { Go, Notify } from "@/types/console";

export function PlatformSettings({ notify, session, go, setDirty }: { notify: Notify; session: Session; go: Go; setDirty?: (value: boolean) => void }) {
  const state = useQuery("/api/platform/settings");
  const [tab, setTab] = useState("Media quality");
  const [reason, setReason] = useState("");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [video, setVideo] = useState("");
  const [busy, setBusy] = useState(false);
  const baseline = useRef("");
  useEffect(() => {
    if (!state.data) return;
    const next = { width: String(state.data.mediaMinWidth ?? ""), height: String(state.data.mediaMinHeight ?? ""), video: String(state.data.maxVideoMb ?? "") };
    setWidth(next.width); setHeight(next.height); setVideo(next.video);
    baseline.current = JSON.stringify(next);
    setReason("");
  }, [state.data]);
  const dirty = Boolean(baseline.current) && (JSON.stringify({ width, height, video }) !== baseline.current || reason.trim().length > 0);
  useEffect(() => { setDirty?.(dirty); return () => setDirty?.(false); }, [dirty]);
  async function save() {
    if (reason.trim().length < 3) { notify("Add a reason before saving settings."); return; }
    const sizes: [string, string][] = [[width, "Minimum width"], [height, "Minimum height"], [video, "Maximum video size"]];
    const badSize = sizes.find(([value]) => !/^\d+$/.test(value.trim()) || Number(value) <= 0);
    if (badSize) { notify(`${badSize[1]} must be a whole number greater than zero.`); return; }
    setBusy(true);
    try {
      await api("/api/platform/settings", { method: "PATCH", body: { mediaMinWidth: Number(width), mediaMinHeight: Number(height), maxVideoMb: Number(video), reason, effectiveOn: new Date().toISOString().slice(0, 10) } });
      notify("Settings saved. Existing content stays published.");
      state.reload();
    } catch (error) { notify(error instanceof Error ? error.message : "Could not save"); }
    finally { setBusy(false); }
  }
  return <><Head code="22 / 24" title="Platform settings" sub="Configure localisation, media standards and platform rules. Policy changes do not remove existing content." />
    {session.user.role === "SUPER_ADMIN" && <div className="banner">Super admin access. Billing rules stay hidden from roles without finance access.</div>}
    <Tabs items={["General", "Media quality", "Privacy", "Billing", "Integrations"]} value={tab} onChange={setTab} />
    <Gate state={state}>{(row) => <div className="settings-layout"><div>
      {tab === "General" && <section className="card panel"><h2>Localisation</h2><div className="kv"><span>Reporting currency</span><b>{row.reportingCurrency}</b><span>Effective</span><b>{day(row.effectiveOn)}</b><span>Updated</span><b>{when(row.updatedAt)}</b><span>Privacy version</span><b>{row.privacyPolicyVersion}</b></div>{row.fxRates && <div className="kv">{Object.entries(row.fxRates).flatMap(([code, rate]) => [<span key={code}>{code}</span>, <b key={`${code}-rate`}>{String(rate)}</b>])}</div>}</section>}
      {tab === "Media quality" && <section className="card panel stack"><h2>Listing photos</h2>{dirty && <div className="banner">You have unsaved changes.</div>}<p className="muted">Resolution is checked after crop. Do not stretch or upscale low-quality originals.</p><div className="field-grid"><label>Minimum width (px)<input value={width} onChange={(event) => setWidth(event.target.value)} /></label><label>Minimum height (px)<input value={height} onChange={(event) => setHeight(event.target.value)} /></label><label>Maximum video (MB)<input value={video} onChange={(event) => setVideo(event.target.value)} /></label></div><Note>A hard fail keeps the draft and asks the agency to replace the file. It does not delete existing published content.</Note><label>Reason for change <abbr className="req" title="Required">*</abbr><textarea value={reason} placeholder="Why is this standard changing?" onChange={(event) => setReason(event.target.value)} /></label>{session.user.role === "SUPER_ADMIN" && <button className="btn gold" disabled={busy} onClick={() => save()}>{busy ? "Saving…" : "Save with effective date"}</button>}</section>}
      {tab === "Privacy" && <section className="card panel stack"><h2>Privacy and security</h2><div className="kv"><span>Policy version</span><b>{row.privacyPolicyVersion}</b><span>Inactivity</span><b>Sign-in ends after 30 minutes idle</b><span>Private messages</span><b>Not stored in reporting views</b></div>{session.user.role === "SUPER_ADMIN" && <button className="btn outline" onClick={() => go("staff")}>Manage staff access</button>}</section>}
      {tab === "Billing" && <section className="card panel">{row.billingRules ? <><h2>Billing rules</h2><div className="kv">{Object.entries(row.billingRules).flatMap(([key, value]) => [<span key={key}>{pretty(key)}</span>, <b key={`${key}-v`}>{String(value)}</b>])}</div></> : <div className="banner">Billing rules are hidden for {pretty(session.user.role)}.</div>}<button className="btn outline" onClick={() => go("subscriptions")}>Open subscriptions</button></section>}
      {tab === "Integrations" && <section className="card panel"><h2>Integrations</h2>{Object.entries(row.integrations || {}).filter(([key]) => key !== "staffTwoFactorRequired").map(([key, value]) => <div className="list-row" key={key}><b>{pretty(key)}</b><Badge status={String(value).includes("connect") && !String(value).includes("not") ? "ACTIVE" : "PENDING"}>{String(value)}</Badge></div>)}</section>}
    </div>
      <aside className="card rail"><h2>Current standard</h2><div className="kv"><span>Photos</span><b>{row.mediaMinWidth}×{row.mediaMinHeight}</b><span>Video</span><b>{row.maxVideoMb} MB</b><span>Currency</span><b>{row.reportingCurrency}</b></div><Note>Policy changes do not automatically remove existing content. Changes are recorded with the reason and the effective date.</Note></aside></div>}</Gate></>;
}
