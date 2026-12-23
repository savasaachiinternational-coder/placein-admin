"use client";

import { useState } from "react";
import { Head } from "@/components/shared/head";
import { Stat } from "@/components/shared/stat";
import { Badge, ConfirmDialog, Field, Gate, Icons, Metrics, Note, Table } from "@/components/ui";
import { useQuery } from "@/hooks/use-query";
import { api, type Session } from "@/lib/api";
import type { Notify } from "@/types/console";

export function Countries({ notify, session }: { notify: Notify; session: Session }) {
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
