"use client";

import { useState } from "react";
import { Stat } from "@/components/shared/stat";
import { Badge, Gate, Icons, Metrics, Note, Table, Thumb, Who } from "@/components/ui";
import { JoinAgencyDialog } from "@/features/agencies/join-agency-dialog";
import { usePageTitle } from "@/hooks/use-page-title";
import { useQuery } from "@/hooks/use-query";
import type { Session } from "@/lib/api";
import { money, pretty } from "@/lib/format";
import type { Go, Notify } from "@/types/console";
import { Hero } from "./hero";

export function AgencyHome({ go, session, notify }: { go: Go; session: Session; notify: Notify }) {
  usePageTitle("Dashboard · PlaceIn");
  const state = useQuery("/api/dashboard/agency");
  const [joinOpen, setJoinOpen] = useState(false);
  return <Gate state={state}>{(data) => <>
    {!session.user.agencyId && <Note>Your account is not linked to an agency yet, so you see only your own listings and leads. Ask PlaceIn head office to add you to your agency, or <button type="button" className="link-btn" onClick={() => setJoinOpen(true)}>send an agency request</button>.</Note>}
    {joinOpen && <JoinAgencyDialog session={session} onClose={() => setJoinOpen(false)} onSent={(message) => { setJoinOpen(false); notify(message); }} />}
    <Hero name={session.user.name} code="01 / 22" sub={`Today’s listings, enquiries, appointments and reel plays for ${session.user.agencyName || "your agency"}.`} kpis={[[data.enquiriesThisMonth, "Enquiries this month"], [data.appointments.length, "Viewings today"]]}><button className="btn gold" onClick={() => go("wizard")}><Icons.Plus size={16} /> Add property</button><button className="btn glass" onClick={() => go("upload")}><Icons.Video size={16} /> Upload reel</button></Hero>
    <Metrics><Stat icon="House" title="Available properties" value={data.available} note="Live listings" tone="green" /><Stat icon="MessageSquareText" title="Open enquiries" value={data.openEnquiries} note={`${data.enquiriesThisMonth} this month`} tone="pink" /><Stat icon="CalendarCheck" title="Upcoming appointments" value={data.upcomingAppointments} note={`${data.appointments.length} today`} tone="purple" /><Stat icon="Users" title="Followers" value={Number(data.followers || 0).toLocaleString()} note={`${Number(data.newFollowers || 0).toLocaleString()} new this month`} tone="blue" /></Metrics>
    <Metrics><Stat icon="Heart" title="Reel likes" value={Number(data.likes || 0).toLocaleString()} note="On the team’s reels" tone="pink" /><Stat icon="Bookmark" title="Saves" value={Number(data.saves || 0).toLocaleString()} note={`${Number(data.propertySaves || 0).toLocaleString()} listings · ${Number(data.reelSaves || 0).toLocaleString()} reels`} /><Stat icon="Share2" title="Reel shares" value={Number(data.shares || 0).toLocaleString()} note="Shared from the app" /><Stat icon="CalendarCheck" title="Completed viewings" value={Number(data.confirmedViewings || 0).toLocaleString()} note="Not a sale" tone="green" /></Metrics>
    <div className="grid two"><section className="card panel"><div className="panel-head"><h2>Today’s appointments</h2><button className="btn ghost sm" onClick={() => go("appointments")}>View calendar</button></div>{data.appointments.map((row: any) => <div className="list-row" key={row.id}><b>{new Date(row.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</b><Who name={row.customer} sub={row.property} /><Badge status={row.status}>{pretty(row.status)}</Badge></div>)}{!data.appointments.length && <div className="empty">No appointments today.</div>}</section>
      <section className="card panel"><h2>Needs attention</h2>{(data.attention || []).map((item: any) => <div className="list-row" key={item.label}><b>{item.label}</b><Badge status={item.count ? "HIGH" : "ACTIVE"}>{item.count}</Badge></div>)}{!(data.attention || []).length && <div className="empty">Nothing is waiting.</div>}</section></div>
    <div className="grid two"><section className="card panel"><h2>Recent enquiries</h2><Table columns={["Customer", "Property", "Status"]} rows={data.recentEnquiries.map((row: any) => [<Who key={row.id} name={row.customer} sub={row.summary} />, row.property || "—", <Badge key="s" status={row.status}>{pretty(row.status)}</Badge>])} onRow={() => go("enquiries")} /></section>
      <section className="card panel"><h2>Latest listings</h2>{(data.properties || []).slice(0, 4).map((row: any) => <button key={row.id} className="list-row" onClick={() => go("property", row.id)}><Thumb url={row.coverUrl} /><span className="stack-name"><b>{row.title}</b><small>{money(row.price, row.currency)}</small></span><Badge status={row.publication === "LIVE" ? "LIVE" : row.status}>{pretty(row.publication === "LIVE" ? "LIVE" : row.status)}</Badge></button>)}</section></div>
  </>}</Gate>;
}
