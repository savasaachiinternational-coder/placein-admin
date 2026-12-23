"use client";

import { useState } from "react";
import { Head } from "@/components/shared/head";
import { Stat } from "@/components/shared/stat";
import { Avatar, Badge, Gate, Metrics, Note, Pager, Select, Table, Who } from "@/components/ui";
import { useQuery } from "@/hooks/use-query";
import { useUrlList } from "@/hooks/use-url-list";
import { api, type Session } from "@/lib/api";
import { day, money, pretty } from "@/lib/format";
import type { Go } from "@/types/console";

export function Subscriptions({ notify, session, go }: { notify: (s: string) => void; session: Session; go: Go }) {
  const list = useUrlList(["page"]);
  const page = Number(list.values.page || 1);
  const state = useQuery(list.ready ? `/api/subscriptions?page=${page}&pageSize=10` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  const [plan, setPlan] = useState("GROWTH");
  const [effectiveOn, setEffectiveOn] = useState("2026-11-01");
  const [reason, setReason] = useState("Agency asked to change allowance.");
  const [picked, setPicked] = useState(0);
  async function change(id: string) {
    try { await api(`/api/subscriptions/${id}/plan`, { method: "POST", body: { plan, effectiveOn, reason } }); notify("Plan change recorded with an effective date."); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not change plan"); }
  }
  return <><Head code="18 / 24" title="Agency subscription management" sub="Manage agency monthly plans, trials and account allowances. Free users stay outside this billing system."><button className="btn outline" onClick={() => go("invoices")}>View payments</button></Head>
    <Gate state={view}>{(data) => {
      const rows = data.data || [];
      const current = rows[picked] || rows[0];
      const count = (status: string) => rows.filter((row: any) => row.status === status).length;
      return <>
        <Metrics><Stat icon="Users" title="Active paid" value={data.activeCount ?? count("ACTIVE")} note={`${data.total} subscriptions`} tone="green" /><Stat icon="FlaskConical" title="Trial agencies" value={data.trialCount ?? count("TRIAL")} note="Trial is not a free-user account" tone="purple" /><Stat icon="Clock" title="Trials ending" value={data.trialsEnding} note="Within 7 days" tone="red" /><Stat icon="CircleX" title="Past due or cancelled" value={data.pastDueCount ?? count("PAST_DUE") + count("CANCELLED")} note="All subscriptions" tone="orange" /></Metrics>
        <Note>{data.rules.trial} {data.rules.overdue} {data.rules.commission}</Note>
        <div className="split"><div>
          <Table active={picked} columns={["Agency", "Plan", "Allowance", "Status", "Fee", "Next billing"]} rows={rows.map((row: any) => [<Who key={row.id} name={row.agency.name} sub={row.agency.country} />, pretty(row.plan), `${row.agency.agentAllowance} agents · ${row.agency.listingAllowance} listings`, <Badge key="s" status={row.status}>{pretty(row.status)}</Badge>, data.financeHidden ? "Hidden" : money(row.monthlyFee, row.currency), day(row.renewsAt)])} onRow={setPicked} /><Pager data={data} page={page} setPage={(next) => list.setValue("page", String(next))} />
        </div>
          <aside className="card rail">{current && <>
            <div className="panel-head"><Avatar name={current.agency.name} /><div><h2>{current.agency.name}</h2><p className="muted">{current.agency.country}</p></div><Badge status={current.status}>{pretty(current.status)}</Badge></div>
            <div className="kv"><span>Plan</span><b>{pretty(current.plan)}</b><span>Monthly fee</span><b>{data.financeHidden ? "Hidden" : money(current.monthlyFee, current.currency)}</b><span>Renews</span><b>{day(current.renewsAt)}</b><span>Trial ends</span><b>{day(current.trialEndsAt)}</b><span>Agents</span><b>{current.agency.agentAllowance}</b><span>Listings</span><b>{current.agency.listingAllowance}</b></div>
            {session.user.financeAccess && <div className="stack"><Select value={plan} set={setPlan} options={["STARTER", "GROWTH", "PROFESSIONAL", "ENTERPRISE"]} /><input type="date" value={effectiveOn} onChange={(event) => setEffectiveOn(event.target.value)} /><textarea value={reason} onChange={(event) => setReason(event.target.value)} /><button className="btn gold" onClick={() => change(current.id)}>Schedule plan change</button></div>}
            <div className="inline-actions"><button className="btn outline" onClick={() => go("agency", current.agency.id)}>View agency</button><button className="btn outline" onClick={() => go("invoices")}>View invoices</button></div>
            {(current.changes || []).length > 0 && <div className="stack"><h3>Scheduled changes</h3>{current.changes.map((change: any) => <p key={change.id || change.effectiveOn}><b>{pretty(change.plan || change.toPlan || "Change")}</b><br /><span className="muted">{day(change.effectiveOn)} · {change.reason}</span></p>)}</div>}
          </>}</aside></div>
      </>;
    }}</Gate></>;
}
