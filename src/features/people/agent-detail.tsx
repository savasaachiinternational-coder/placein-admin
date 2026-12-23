"use client";

import { useEffect, useState } from "react";
import { Head } from "@/components/shared/head";
import { PickFirst } from "@/components/shared/pick-first";
import { Stat } from "@/components/shared/stat";
import { Avatar, Badge, Gate, Metrics, Note, Table, Thumb } from "@/components/ui";
import { screenLabel } from "@/config/navigation";
import { useQuery } from "@/hooks/use-query";
import { api, type Session } from "@/lib/api";
import { pretty } from "@/lib/format";
import type { Go } from "@/types/console";
import { AgencyLink } from "./agency-link";
import { MemberAccount } from "./member-account";
import { ReassignBox } from "./reassign-box";

export function AgentDetail({ id, go, notify, session }: { id: string; go: Go; notify: (s: string) => void; session: Session }) {
  const state = useQuery(id ? `/api/agents/${id}` : null);
  const [flags, setFlags] = useState<any>(null);
  const [target, setTarget] = useState("");
  const [reason, setReason] = useState("Agent left the agency.");
  useEffect(() => { if (state.data) setFlags(state.data); }, [state.data]);
  if (!id) return <PickFirst path="/api/agents?pageSize=1&status=ACTIVE" go={(value) => go("agent", value)} label="agent" />;
  // Mirrors the API rule: owners and managers run the team, nobody edits themselves, and only head office edits the owner.
  function manageable(row: any) {
    if (session.user.kind === "staff") return true;
    if (!["OWNER", "MANAGER"].includes(session.user.role) || row.id === session.user.id || row.role === "OWNER") return false;
    return row.role !== "MANAGER" || session.user.role === "OWNER";
  }
  async function save() {
    await api(`/api/agents/${id}`, { method: "PATCH", body: { canCreateListings: flags.canCreateListings, canUploadReels: flags.canUploadReels, canManageEnquiries: flags.canManageEnquiries, canViewProjects: flags.canViewProjects, canBookAppointments: flags.canBookAppointments, canViewReports: flags.canViewReports, publishRequiresApproval: flags.publishRequiresApproval } });
    notify("Permissions saved.");
    state.reload();
  }
  async function reassign() {
    try { await api(`/api/agents/${id}/reassign`, { method: "POST", body: { toAgentId: target, reason, deactivate: true } }); notify("Open work moved. The departing account is deactivated."); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not reassign"); }
  }
  const permissionCopy: Record<string, [string, string]> = {
    canCreateListings: ["Create and edit assigned listings", "Allow the agent to create and edit listings assigned to them."],
    canUploadReels: ["Upload reels", "Allow the agent to upload finished property reels."],
    canManageEnquiries: ["Manage assigned enquiries and appointments", "Allow the agent to handle enquiries and appointments for assigned work."],
    canViewProjects: ["View assigned projects", "The agent can open listings in projects they are assigned to, as well as their own."],
    canBookAppointments: ["Book and change appointments", "Allow the agent to confirm, reschedule and complete viewings."],
    canViewReports: ["See performance reports", "Allow views, watch time, likes, saves and confirmed viewings for their work."],
    publishRequiresApproval: ["Publish without approval", "When off, a manager must approve before content goes live."],
  };
  return <Gate state={state}>{(row) => <>
    <Head code={screenLabel(session.user.kind === "staff", "13", "05")} title={row.name} sub={`${pretty(row.role)} at ${row.agency.name} · ${row.email}`} crumb={<div className="crumb"><button onClick={() => go(session.user.kind === "staff" ? "agents" : "team")}>{session.user.kind === "staff" ? "Agents" : "Team"}</button><span aria-hidden="true">›</span>{row.name}</div>}><Badge status={row.status}>{pretty(row.status)}</Badge>{manageable(row) && <button className="btn gold" onClick={() => save().catch((error) => notify(error.message))}>Save permissions</button>}</Head>
    {!manageable(row) && <Note>{row.id === session.user.id ? "This is your account. The agency owner or head office can change your role and access." : "Only the agency owner or a manager can change this person's access."}</Note>}
    <div className="who" style={{ marginBottom: 14 }}><Avatar name={row.name} /><p><b>{row.name}</b><small>{row.agency.name} · {row.agency.country}</small></p></div>
    <Metrics><Stat icon="House" title="Available listings" value={row.properties.length} note="Assigned now" tone="green" /><Stat icon="MessageSquareText" title="Recent enquiries" value={row.enquiries.length} note={row.medianResponseMinutes ? `${row.medianResponseMinutes} min median response` : "No answered enquiries yet"} tone="pink" /><Stat icon="CalendarDays" title="Appointments" value={row.appointments.length} note="Latest records" tone="purple" /><Stat icon="Shield" title="Password" value="Hashed" note="Never returned by the API" /></Metrics>
    <div className="grid three"><section className="card panel"><h2>Basic information</h2><div className="kv"><span>Full name</span><b>{row.name}</b><span>Role</span><b>{pretty(row.role)}</b><span>Email</span><b>{row.email}</b><span>Status</span><b>{pretty(row.status)}</b><span>Agency</span><b>{row.agency.name}</b></div></section>
      <section className="card panel"><h2>Permissions</h2><p className="muted">Changes apply inside this agency only.</p>{flags && Object.keys(permissionCopy).map((key) => <button key={key} className="toggle-row" disabled={!manageable(row)} onClick={() => setFlags({ ...flags, [key]: !flags[key] })}><span>{permissionCopy[key][0]}<small>{permissionCopy[key][1]}</small></span><i className={flags[key] ? "on" : ""}><b /></i></button>)}<button className="btn outline" onClick={() => api(`/api/agents/${id}/availability`, { method: "PUT", body: { windows: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, startMin: 9 * 60, endMin: 17 * 60 })) } }).then(() => notify("Weekday availability set to 09:00–17:00.")).catch((error) => notify(error.message))}>Set weekday hours 09:00–17:00</button></section>
      <div><section className="card panel"><h2>Assigned projects</h2>{row.projects.map((project: any) => <button key={project.id} className="list-row" onClick={() => go("project", project.id)}><Thumb url={project.imageUrl} /><span className="stack-name"><b>{project.name}</b><small>{project.city}</small></span></button>)}{!row.projects.length && <div className="empty">No projects assigned.</div>}</section>{session.user.kind === "staff" && session.user.role !== "MAINTENANCE" && <AgencyLink row={row} notify={notify} onSaved={state.reload} />}{manageable(row) && <MemberAccount row={row} session={session} notify={notify} onSaved={state.reload} />}{manageable(row) && row.status !== "DEACTIVATED" && <ReassignBox colleagues={row.colleagues || []} self={row.id} target={target} setTarget={setTarget} reason={reason} setReason={setReason} onSave={reassign} />}</div></div>
    <Table columns={["Property", "Reference", "Publication", "Status"]} rows={row.properties.map((property: any) => [<div className="who" key={property.id}><Thumb url={property.coverUrl} /><b>{property.title}</b></div>, property.reference, <Badge key="p" status={property.publication}>{pretty(property.publication)}</Badge>, <Badge key="s" status={property.status}>{pretty(property.status)}</Badge>])} onRow={(index) => go("property", row.properties[index].id)} />
  </>}</Gate>;
}
