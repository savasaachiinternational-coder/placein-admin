"use client";

import { useState } from "react";
import { Head } from "@/components/shared/head";
import { Avatar, Badge, Field, Gate, Icons, Note, Pager, Select, Table, Who } from "@/components/ui";
import { useAllRows } from "@/hooks/use-all-rows";
import { useQuery } from "@/hooks/use-query";
import { useSettled } from "@/hooks/use-settled";
import { useUrlList } from "@/hooks/use-url-list";
import { api, downloadCsv, type Session } from "@/lib/api";
import { day, pretty, when } from "@/lib/format";
import { emailError, newPasswordError, phoneError, requiredText } from "@/lib/validation";
import type { Go } from "@/types/console";

export function People({ team, go, countryQuery, session, notify }: { team: boolean; go: Go; countryQuery: string; session: Session; notify: (s: string) => void }) {
  const list = useUrlList(["q", "status", "page"]);
  const search = useSettled(list.values.q, list.ready);
  const page = Number(list.values.page || 1);
  const [showInvite, setShowInvite] = useState(false);
  const [form, setForm] = useState({ fullName: "", email: "", password: "", phone: "", agencyId: session.user.agencyId || "", agencyRole: "AGENT" });
  const agencies = useAllRows(session.user.kind === "staff" && showInvite ? "/api/agencies" : null);
  const state = useQuery(list.ready ? `/api/agents?page=${page}&pageSize=10&q=${encodeURIComponent(search)}&status=${list.values.status}${countryQuery ? `&${countryQuery}` : ""}` : null);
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
    const problem = requiredText(form.fullName, "Name") || emailError(form.email) || newPasswordError(form.password) || phoneError(form.phone) || (session.user.kind === "staff" && !form.agencyId ? "Choose an agency." : "");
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
    <div className="filters"><input aria-label="Search agents" value={list.values.q} placeholder="Search agent name or email" onChange={(event) => list.setValue("q", event.target.value)} /><Select label="Status" value={list.values.status} set={(value) => list.setValue("status", value)} options={["", "ACTIVE", "INVITED", "RESTRICTED", "DEACTIVATED", "REVIEW"]} labels={["Account status", "Active", "Invited", "Restricted", "Deactivated", "Review"]} />{(list.values.q || list.values.status) && <button className="btn ghost sm" onClick={list.clear}>Clear filters</button>}</div>
    <Gate state={view}>{(data) => {
      const current = data.data[picked] || data.data[0];
      return <div className="split"><div><Table active={picked} empty="No agents match. Clear filters" columns={["Agent", "Agency", "Role", "Listings", "Status", "Last active", ""]} rows={data.data.map((row: any) => [<Who key={row.id} name={row.name} sub={row.email} />, row.agency?.name || "Independent", pretty(row.role), row.propertyCount, <Badge key="s" status={row.status}>{pretty(row.status)}</Badge>, day(row.lastActivityAt), <button key="v" className="btn outline sm" onClick={(event) => { event.stopPropagation(); go("agent", row.id); }}>View</button>])} onRow={setPicked} /><Pager data={data} page={page} setPage={(value) => list.setValue("page", String(value))} /></div>
        {current && <aside className="card rail"><Avatar name={current.name} /><h2>{current.name}</h2><p className="muted">{current.agency?.name || "Independent"} · {pretty(current.role)}</p><div className="kv"><span>Listings</span><b>{current.propertyCount}</b><span>Projects</span><b>{current.projectCount}</b><span>Status</span><b>{pretty(current.status)}</b><span>Last active</span><b>{when(current.lastActivityAt)}</b></div><button className="btn gold" onClick={() => go("agent", current.id)}>Open agent profile</button><Note>There is no individual agent invoice. Accounts sit inside the agency monthly plan.</Note></aside>}
      </div>;
    }}</Gate></>;
}
