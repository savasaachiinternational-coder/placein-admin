"use client";

import { Stat } from "@/components/shared/stat";
import { Badge, Gate, Icons, Metrics, Table, Who } from "@/components/ui";
import type { View } from "@/config/routes";
import { usePageTitle } from "@/hooks/use-page-title";
import { useQuery } from "@/hooks/use-query";
import type { Session } from "@/lib/api";
import { day, money, pretty, when } from "@/lib/format";
import type { Go } from "@/types/console";
import { Hero } from "./hero";

export function CompanyHome({ go, session }: { go: Go; session: Session }) {
  usePageTitle("Company dashboard · PlaceIn");
  const state = useQuery("/api/dashboard/company");
  return <Gate state={state}>{(data) => {
    const t = data.totals;
    const seatPct = data.seats.total ? Math.min(100, (data.seats.used / data.seats.total) * 100) : 0;
    const listingPct = data.listingsAllowance.total ? Math.min(100, (data.listingsAllowance.used / data.listingsAllowance.total) * 100) : 0;
    const quiet = data.team.filter((row: any) => row.status === "ACTIVE" && row.liveListings === 0).length;
    const overdue = (data.invoicesDue || []).filter((row: any) => row.status === "OVERDUE").length;
    const attention = [
      { label: "Enquiries with no agent", count: t.unassignedEnquiries, go: "enquiries" as View },
      { label: "Listings waiting for your approval", count: t.pendingApprovals, go: "approvals" as View },
      { label: "Overdue invoices", count: overdue, go: "agency" as View },
      { label: "Active agents with no live listing", count: quiet, go: "team" as View },
    ];
    return <>
      <Hero name={data.agency.name} sub={`Company overview · ${[data.agency.city, data.agency.country].filter(Boolean).join(", ") || "Your agency"} · ${data.agency.code}. Every agent, listing and lead in your agency.`} kpis={[[`${data.seats.used}/${data.seats.total}`, "Agent seats used"], [t.liveListings, "Live listings"]]}>
        <button className="btn gold" onClick={() => go("team")}><Icons.UserPlus size={16} /> Add agent</button>
        <button className="btn outline" onClick={() => go("wizard")}><Icons.Plus size={16} /> Add property</button>
      </Hero>
      {data.agency.status !== "ACTIVE" && <div className="banner">This agency is {pretty(data.agency.status).toLowerCase()}. Some actions are paused until head office reactivates it.</div>}
      <Metrics cols={6}>
        <Stat icon="House" title="Live listings" value={t.liveListings} note={`${data.listingsAllowance.total} allowed on plan`} tone="green" onClick={() => go("properties")} />
        <Stat icon="MessageSquareText" title="Open enquiries" value={t.openEnquiries} note={`${t.unassignedEnquiries} unassigned`} tone="pink" onClick={() => go("enquiries")} />
        <Stat icon="CalendarCheck" title="Upcoming viewings" value={t.upcomingViewings} note="Booked across the team" tone="purple" onClick={() => go("appointments")} />
        <Stat icon="CircleDollarSign" title="Open offers" value={t.openOffers} note="Waiting for a decision" tone="orange" onClick={() => go("offers")} />
        <Stat icon="BadgeCheck" title="Deals this month" value={t.dealsThisMonth} note="Sold or let" tone="green" onClick={() => go("outcomes")} />
        <Stat icon="Inbox" title="Enquiries this month" value={t.enquiriesThisMonth} note="All agents" onClick={() => go("enquiries")} />
      </Metrics>
      <section className="card panel"><div className="panel-head"><h2>Team performance</h2><button className="btn ghost sm" onClick={() => go("team")}>Manage team</button></div>
        <Table empty="No agents yet. Add your first agent" columns={["Agent", "Role", "Status", "Live listings", "Open enquiries", "Enquiries (30 days)", "Upcoming viewings", "Reel views", ""]} rows={data.team.map((row: any) => [<Who key={row.id} name={row.name} sub={row.email} />, pretty(row.role), <Badge key="s" status={row.status}>{pretty(row.status)}</Badge>, row.liveListings, row.openEnquiries, row.enquiries30d, row.upcomingViewings, row.reelViews, <button key="v" className="btn outline sm" onClick={(event) => { event.stopPropagation(); go("agent", row.id); }}>View</button>])} onRow={(index) => go("agent", data.team[index].id)} />
      </section>
      <div className="grid three">
        <section className="card panel stack"><h2>Plan usage</h2>
          <div className="meter"><span style={{ width: 110 }}>Agent seats</span><i style={{ width: `${seatPct}%` }} /><b>{data.seats.used}/{data.seats.total}</b></div>
          <div className="meter"><span style={{ width: 110 }}>Live listings</span><i style={{ width: `${listingPct}%` }} /><b>{data.listingsAllowance.used}/{data.listingsAllowance.total}</b></div>
          {data.subscription ? <div className="kv"><span>Plan</span><b>{pretty(data.subscription.plan)}</b><span>Status</span><b>{pretty(data.subscription.status)}</b>{data.subscription.trialEndsAt && data.subscription.status === "TRIAL" && <><span>Trial ends</span><b>{day(data.subscription.trialEndsAt)}</b></>}<span>Renews</span><b>{day(data.subscription.renewsAt)}</b>{data.subscription.monthlyFee != null && <><span>Monthly fee</span><b>{money(data.subscription.monthlyFee, data.subscription.currency)}</b></>}</div> : <p className="muted">No subscription on file.</p>}
        </section>
        <section className="card panel"><h2>Needs attention</h2>{attention.map((item) => <button key={item.label} className="list-row" onClick={() => item.go === "agency" ? go("agency", data.agency.id) : go(item.go)}><b>{item.label}</b><Badge status={item.count ? "HIGH" : "ACTIVE"}>{item.count}</Badge></button>)}
          {data.invoicesDue && data.invoicesDue.length > 0 && <><h3 style={{ marginTop: 14 }}>Invoices due</h3>{data.invoicesDue.map((row: any) => <div className="list-row" key={row.id}><span className="stack-name"><b>{row.number}</b><small>Due {day(row.dueDate)}</small></span><Badge status={row.status}>{money(row.outstanding, row.currency)}</Badge></div>)}</>}
        </section>
        <section className="card panel"><div className="panel-head"><h2>Recent activity</h2><button className="btn ghost sm" onClick={() => go("agency", data.agency.id)}>All activity</button></div>{data.activity.map((item: any) => <div className="timeline-item" key={item.id}><b>{pretty(item.action.replace(/\./g, "_"))}</b><small>{item.actorName} · {when(item.createdAt)}</small>{item.detail && <small className="muted">{item.detail}</small>}</div>)}{!data.activity.length && <div className="empty">No activity yet.</div>}</section>
      </div>
    </>;
  }}</Gate>;
}
