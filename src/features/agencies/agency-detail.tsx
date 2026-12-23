"use client";

import { useState } from "react";
import { Head } from "@/components/shared/head";
import { PickFirst } from "@/components/shared/pick-first";
import { Stat } from "@/components/shared/stat";
import { Badge, ConfirmDialog, Field, Gate, Icons, Metrics, Table } from "@/components/ui";
import { useQuery } from "@/hooks/use-query";
import { api, type Session } from "@/lib/api";
import { day, money, pretty, when } from "@/lib/format";
import { emailError, phoneError, requiredText } from "@/lib/validation";
import type { Go, Notify } from "@/types/console";

export function AgencyDetail({ id, go, notify, session }: { id: string; go: Go; notify: Notify; session: Session }) {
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
