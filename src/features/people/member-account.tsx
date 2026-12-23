"use client";

import { useEffect, useState } from "react";
import { ConfirmDialog, Field, Select } from "@/components/ui";
import { api, type Session } from "@/lib/api";
import { newPasswordError, phoneError, requiredText } from "@/lib/validation";
import type { Notify } from "@/types/console";

export function MemberAccount({ row, session, notify, onSaved }: { row: any; session: Session; notify: Notify; onSaved: () => void }) {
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
    const next = { fullName: requiredText(form.fullName, "Name"), phone: form.phone.trim() ? phoneError(form.phone) : "", password: form.password ? newPasswordError(form.password) : "" };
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
