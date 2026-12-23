"use client";

import { useState } from "react";
import { Head } from "@/components/shared/head";
import { Stat } from "@/components/shared/stat";
import { ConfirmDialog, Field, Gate, Metrics, Pager, Select, Table, Who } from "@/components/ui";
import { useQuery } from "@/hooks/use-query";
import { api, type Session } from "@/lib/api";
import { pretty, when } from "@/lib/format";
import { emailError, newPasswordError, requiredText } from "@/lib/validation";
import type { Notify } from "@/types/console";

const ROLES = ["ADMIN_SUPPORT", "MAINTENANCE", "SUPER_ADMIN"];

export function Staff({ notify, session }: { notify: Notify; session: Session }) {
  const [includeDisabled, setIncludeDisabled] = useState(false);
  const state = useQuery(`/api/staff${includeDisabled ? "?includeDisabled=1" : ""}`);
  const [auditPage, setAuditPage] = useState(1);
  const audit = useQuery(`/api/platform/audit?page=${auditPage}&pageSize=10`);
  const blank = { name: "", email: "", role: "ADMIN_SUPPORT", password: "", financeAccess: false };
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [confirmAdmin, setConfirmAdmin] = useState(false);
  const [pendingRevoke, setPendingRevoke] = useState<any>(null);
  const [pendingRole, setPendingRole] = useState<{ row: any; role: string } | null>(null);
  function problems() {
    const next = {
      name: requiredText(form.name, "Name"),
      email: emailError(form.email),
      password: newPasswordError(form.password),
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
      await api("/api/staff", { method: "POST", body: form });
      setForm(blank);
      setConfirmAdmin(false);
      notify("Staff account created.");
      state.reload();
    } catch (error) { notify(error instanceof Error ? error.message : "Could not create staff"); }
    finally { setBusy(false); }
  }
  async function change(row: any, body: { role?: string; financeAccess?: boolean }, done: string) {
    setBusy(true);
    try { await api(`/api/staff/${row.id}`, { method: "PATCH", body }); notify(done); setPendingRole(null); state.reload(); audit.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not change access"); }
    finally { setBusy(false); }
  }
  async function revoke(id: string) {
    setBusy(true);
    try { await api(`/api/staff/${id}/revoke-sessions`, { method: "POST", body: {} }); notify("Sessions revoked."); setPendingRevoke(null); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not revoke sessions"); }
    finally { setBusy(false); }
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
    <Gate state={state}>{(payload) => { const rows = Array.isArray(payload) ? payload : payload.data || []; return <Metrics><Stat icon="UserCog" title="Staff accounts" value={rows.length} note={includeDisabled ? "Including disabled" : "Active directory"} /><Stat icon="KeyRound" title="Open sessions" value={rows.reduce((sum: number, row: any) => sum + Number(row.openSessions || 0), 0)} note="Can be revoked" tone="orange" /><Stat icon="Coins" title="Finance access" value={rows.filter((row: any) => row.financeAccess).length} note="Super admin only" tone="purple" /></Metrics>; }}</Gate>
    {session.user.role === "SUPER_ADMIN" && <section className="card panel stack"><h2>Add a staff account</h2><div className="field-grid">
      <Field label="Name" required error={errors.name}><input value={form.name} placeholder="Lina Rahman" onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
      <Field label="Email" required error={errors.email}><input value={form.email} placeholder="lina@placein.com" onChange={(event) => setForm({ ...form, email: event.target.value })} /></Field>
      <Field label="Temporary password" required error={errors.password}><input type="password" value={form.password} placeholder="At least 10 characters" onChange={(event) => setForm({ ...form, password: event.target.value })} /></Field>
      <Field label="Role" required error={errors.role}><Select value={form.role} set={(role) => setForm({ ...form, role })} options={ROLES} /></Field>
    </div>{form.role === "ADMIN_SUPPORT" && <label className="muted" style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 8 }}><input type="checkbox" checked={form.financeAccess} onChange={(event) => setForm({ ...form, financeAccess: event.target.checked })} /> Can see and record payments</label>}<button className="btn gold" disabled={busy} onClick={create}>{busy ? "Creating…" : "Create staff"}</button></section>}
    <label className="muted"><input type="checkbox" checked={includeDisabled} onChange={(event) => setIncludeDisabled(event.target.checked)} /> Show disabled accounts</label>
    <Gate state={state}>{(payload) => { const rows = Array.isArray(payload) ? payload : payload.data || []; return <div className="split"><div><Table empty="No staff accounts" columns={["Person", "Role", "Finance", "Sessions", "Last login"]} rows={rows.map((row: any) => [<Who key={row.id} name={row.name} sub={row.email} />, pretty(row.role), row.financeAccess ? "Yes" : "No", row.openSessions, when(row.lastLoginAt)])} /></div>
      <aside className="card rail"><h2>Account actions</h2><p className="muted">Support does day-to-day work, with payments only if you allow it. Maintenance sees platform health and technical tickets. Revoke signs that person out everywhere.</p>{rows.map((row: any) => <div className="list-row pair" key={row.id}><Who name={row.name} sub={pretty(row.role)} /><span className="inline-actions" style={{ flexWrap: "wrap" }}>{row.id !== session.user.id && <Select value={row.role} set={(role) => { if (role !== row.role) setPendingRole({ row, role }); }} options={ROLES} />}{row.role === "ADMIN_SUPPORT" && <button className="btn outline sm" disabled={busy} aria-label={`${row.financeAccess ? "Remove" : "Give"} finance access for ${row.name}`} onClick={() => change(row, { financeAccess: !row.financeAccess }, "Finance access changed.")}>{row.financeAccess ? "Remove finance" : "Give finance"}</button>}<button className="btn outline sm" aria-label={`Revoke sessions for ${row.name}`} onClick={() => setPendingRevoke(row)}>Revoke</button></span></div>)}</aside></div>; }}</Gate>
    <section className="card panel"><h2>Audit history</h2><Gate state={audit}>{(data) => <><Table columns={["When", "Actor", "Action", "Detail"]} rows={data.data.map((row: any) => [when(row.createdAt), `${row.actorName} (${pretty(row.actorRole)})`, pretty(row.action), row.detail])} /><Pager data={data} page={auditPage} setPage={setAuditPage} /></>}</Gate></section>
    {confirmAdmin && <ConfirmDialog title="Create a super admin?" body="This account can suspend agencies, archive records and create other admins." confirmLabel="Create super admin" danger busy={busy} onCancel={() => setConfirmAdmin(false)} onConfirm={create} />}
    {pendingRole && <ConfirmDialog title={`Make ${pendingRole.row.name} ${pretty(pendingRole.role)}?`} body="Their access changes straight away." confirmLabel="Change role" danger={pendingRole.role === "SUPER_ADMIN"} busy={busy} onCancel={() => setPendingRole(null)} onConfirm={() => change(pendingRole.row, { role: pendingRole.role }, "Role changed.")} />}
    {pendingRevoke && <ConfirmDialog title={`Revoke sessions for ${pendingRevoke.name}?`} body="They will need to sign in again." confirmLabel="Revoke sessions" danger busy={busy} onCancel={() => setPendingRevoke(null)} onConfirm={() => revoke(pendingRevoke.id)} />}
  </>;
}
