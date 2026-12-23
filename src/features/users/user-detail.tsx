"use client";

import { useState } from "react";
import { Head } from "@/components/shared/head";
import { PickFirst } from "@/components/shared/pick-first";
import { Stat } from "@/components/shared/stat";
import { Avatar, Badge, ConfirmDialog, Gate, Icons, Metrics, Note, Table } from "@/components/ui";
import { useQuery } from "@/hooks/use-query";
import { api, type Session } from "@/lib/api";
import { day, money, pretty, when } from "@/lib/format";
import type { Go, Notify } from "@/types/console";

export function UserDetail({ id, go, notify, session }: { id: string; go: Go; notify: Notify; session: Session }) {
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
        <section className="card panel stack"><h2>Support and privacy</h2><label>Reason <abbr className="req" title="Required">*</abbr><textarea value={reason} placeholder="Why is this change being made?" onChange={(event) => setReason(event.target.value)} /></label><div className="inline-actions"><button className="btn gold" disabled={busy} onClick={() => act(`/api/users/${row.id}/support`)}>Open support ticket</button><button className="btn outline" disabled={busy} onClick={() => act(`/api/users/${row.id}/deletion-request`)}>Request deletion</button>{session.user.role === "SUPER_ADMIN" && <button className="btn danger" onClick={() => setPending("anonymise")}>Anonymise</button>}</div></section></div>
      {pending && <ConfirmDialog title={`Anonymise ${row.name}?`} body="The name, email and phone are removed. Enquiry history stays. This cannot be undone." reason={reason} onReason={setReason} danger busy={busy} confirmLabel="Anonymise" onCancel={() => setPending("")} onConfirm={() => act(`/api/users/${row.id}/confirm-deletion`)} />}
    </>;
  }}</Gate>;
}
