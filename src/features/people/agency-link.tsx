"use client";

import { useEffect, useState } from "react";
import { ConfirmDialog, Field, Select } from "@/components/ui";
import { useAllRows } from "@/hooks/use-all-rows";
import { api } from "@/lib/api";
import { pretty } from "@/lib/format";
import type { Notify } from "@/types/console";

export function AgencyLink({ row, notify, onSaved }: { row: any; notify: Notify; onSaved: () => void }) {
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
