"use client";

import { useRouter } from "next/navigation";
import { Series } from "@/components/shared/series";
import { Stat } from "@/components/shared/stat";
import { Badge, Gate, Icons, Metrics, Table, Who } from "@/components/ui";
import { usePageTitle } from "@/hooks/use-page-title";
import { useQuery } from "@/hooks/use-query";
import { downloadCsv, type Session } from "@/lib/api";
import { pretty, when } from "@/lib/format";
import type { Go } from "@/types/console";
import { Hero } from "./hero";

export function OfficeHome({ go, countryQuery, session, notify }: { notify: (message: string) => void; go: Go; countryQuery: string; session: Session }) {
  usePageTitle("Dashboard · PlaceIn");
  const router = useRouter();
  const state = useQuery(`/api/dashboard/office${countryQuery ? `?${countryQuery}` : ""}`);
  const open = (path: string) => router.push(path);
  return <Gate state={state}>{(data) => <>
    <Hero name={session.user.name} code="01 / 24" sub={`Platform overview · ${data.scope}. Paying agencies and free property seekers are counted separately. Updated ${when(data.updatedAt)}.`} kpis={data.attention.map((item: any) => [item.count, item.label])}><button className="btn gold" onClick={() => go("agencies")}><Icons.Building2 size={16} /> View agencies</button><button className="btn glass" onClick={() => downloadCsv("agencies").catch((error) => notify(error.message))}><Icons.Download size={16} /> Export agencies</button></Hero>
    <Metrics><Stat icon="Building2" title="Active agencies" value={data.agencies.active} note={`${data.agencies.joinedThisMonth} joined this month`} onClick={() => open("/agencies?status=ACTIVE")} /><Stat icon="Users" title="Agent accounts" value={data.agents} note="Active memberships" tone="purple" onClick={() => open("/agents")} /><Stat icon="House" title="Available listings" value={data.liveProperties} note="Live and available" tone="green" onClick={() => open("/properties?publication=LIVE&status=AVAILABLE")} /><Stat icon="KeyRound" title="Reported sold or let" value={data.reportedSoldOrLet} note="This month, agency reported" tone="orange" onClick={() => open("/outcomes")} /></Metrics>
    <Metrics><Stat icon="Download" title="Downloads" value={data.downloads.toLocaleString()} note="Store reports, not accounts" tone="blue" onClick={() => open("/analytics")} /><Stat icon="UserRound" title="Registered users" value={data.freeUsers.registered.toLocaleString()} note={`${data.freeUsers.newThisMonth} new this month`} tone="purple" onClick={() => open("/users")} /><Stat icon="MessageSquareText" title="Enquiries" value={data.enquiries} note={`${data.offers} offers · ${data.appointments} appointments`} tone="pink" onClick={() => open("/enquiries")} /><Stat icon="CircleDollarSign" title="Paid invoices" value={data.finance ? `£${data.finance.paidInvoicesGbp.toLocaleString()}` : "Hidden"} note={data.finance ? "GBP reporting currency" : "Finance access required"} tone="green" onClick={() => open(data.finance ? "/invoices?status=PAID" : "/invoices")} /></Metrics>
    {!data.finance && <div className="banner">Subscription revenue, overdue balances and failed payments are hidden for this role.</div>}
    {data.finance && <Metrics cols={3}><Stat icon="Coins" title="Outstanding" value={`£${data.finance.outstandingGbp.toLocaleString()}`} note="Converted to GBP" onClick={() => open("/invoices")} /><Stat icon="TriangleAlert" title="Overdue" value={`£${data.finance.overdueGbp.toLocaleString()}`} note="Still unpaid after the due date" tone="red" onClick={() => open("/invoices?status=OVERDUE")} /><Stat icon="CircleX" title="Failed attempts" value={data.finance.failedAttempts} note="From payment-provider records" tone="orange" onClick={() => open("/invoices")} /></Metrics>}
    <div className="grid two">
      <Series series={data.series} label="Property views" />
      <section className="card panel"><h2>Needs attention</h2>{data.attention.map((item: any) => <button className="list-row" key={item.label} onClick={() => go(item.label.includes("Agency") ? "agencies" : "approvals")}><b>{item.label}</b><Badge status={item.count ? "HIGH" : "ACTIVE"}>{item.count}</Badge><span>Open</span></button>)}</section>
    </div>
    <Table columns={["Agency", "Country", "Agents", "Status", ""]} rows={data.latestAgencies.map((row: any) => [<Who key={row.id} name={row.name} sub="Latest agency" />, row.country, row.agents, <Badge key="s" status={row.status}>{pretty(row.status)}</Badge>, <button key="v" className="btn outline sm" onClick={(event) => { event.stopPropagation(); go("agency", row.id); }}>View</button>])} onRow={(index) => go("agency", data.latestAgencies[index].id)} />
  </>}</Gate>;
}
