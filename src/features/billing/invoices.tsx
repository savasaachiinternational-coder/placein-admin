"use client";

import { useState } from "react";
import { Head } from "@/components/shared/head";
import { Stat } from "@/components/shared/stat";
import { Avatar, Badge, Gate, Icons, Metrics, Note, Pager, Select, Table } from "@/components/ui";
import { useQuery } from "@/hooks/use-query";
import { useUrlList } from "@/hooks/use-url-list";
import { api, downloadCsv, type Session } from "@/lib/api";
import { day, money, pretty } from "@/lib/format";
import { sameCurrency } from "@/lib/metrics";
import type { Go, Notify } from "@/types/console";

export function Invoices({ notify, session, go }: { notify: Notify; session: Session; go: Go }) {
  const list = useUrlList(["status", "page", "sort", "order"]);
  const page = Number(list.values.page || 1);
  const [picked, setPicked] = useState(0);
  const state = useQuery(list.ready ? `/api/invoices?page=${page}&pageSize=10&status=${list.values.status}&sort=${list.values.sort}&order=${list.values.order}` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  const sortKeys = ["name", "", "amount", "", "", "status"];
  async function act(id: string, path: string, body?: unknown) {
    try { await api(`/api/invoices/${id}/${path}`, { method: "POST", body: body || {} }); notify("Invoice updated from the payment record."); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not update invoice"); }
  }
  return <><Head code="19 / 24" title="Monthly payments and overdue accounts" sub="Track monthly agency fees, invoices and payment collection. Property seekers are not charged."><button className="btn gold" onClick={() => downloadCsv("invoices").catch((error) => notify(error.message))}><Icons.Download size={16} /> Export invoices</button></Head>
    <Note>Agency subscription fees only. Property seekers are not charged. Payment status comes from the stored payment record.</Note>
    <div className="filters"><Select value={list.values.status} set={(value) => list.setValue("status", value)} options={["", "PAID", "UNPAID", "PARTIALLY_PAID", "OVERDUE", "VOID", "REFUNDED"]} labels={["All statuses", "Paid", "Unpaid", "Partially paid", "Overdue", "Void", "Refunded"]} />{list.values.status && <button className="btn ghost sm" onClick={list.clear}>Clear filters</button>}</div>
    <Gate state={view}>{(data) => {
      const rows = data.data || [];
      const current = rows[picked] || rows[0];
      const summary = data.summary || {};
      const count = (name: string) => rows.filter((row: any) => row.status === name).length;
      const outstanding = summary.outstanding
        ? money(summary.outstanding.amount, summary.outstanding.currency)
        : summary.mixed
          ? "Mixed currencies"
          : sameCurrency(rows, (row) => Math.max(0, row.amount - row.amountPaid)) || "—";
      const failed = summary.failed ?? rows.reduce((sum: number, row: any) => sum + (row.attempts || []).filter((attempt: any) => attempt.status === "FAILED").length, 0);
      return <>
        <Metrics><Stat icon="CircleCheck" title="Paid invoices" value={`${summary.paid ?? count("PAID")} / ${data.total}`} note="All matching invoices" tone="green" /><Stat icon="Clock" title="Overdue" value={summary.overdue ?? count("OVERDUE")} note="Still unpaid after the due date" tone="red" /><Stat icon="Coins" title="Outstanding" value={outstanding} note="All matching invoices" tone="purple" /><Stat icon="TriangleAlert" title="Failed attempts" value={failed} note="All matching invoices" tone="orange" /></Metrics>
        <div className="split"><div><Table active={picked} empty="No invoices match. Clear filters" sort={sortKeys.includes(list.values.sort) ? { index: sortKeys.indexOf(list.values.sort), dir: list.values.order === "asc" ? "asc" : "desc" } : null} onSort={(index) => { const key = sortKeys[index]; if (!key) return; list.setValue("order", list.values.sort === key && list.values.order !== "asc" ? "asc" : "desc"); list.setValue("sort", key); }} columns={["Invoice / agency", "Month", "Amount", "Paid", "Outstanding", "Status"]} rows={rows.map((row: any) => [<span key={row.id} className="stack-name"><b>{row.number}</b><small>{row.agency.name}</small></span>, row.billingMonth, money(row.amount, row.currency), money(row.amountPaid, row.currency), money(Math.max(0, row.amount - row.amountPaid), row.currency), <Badge key="s" status={row.status}>{pretty(row.status)}</Badge>])} onRow={setPicked} /><Pager data={data} page={page} setPage={(value) => list.setValue("page", String(value))} /></div>
          <aside className="card rail">{current ? <>
            <div className="panel-head"><Avatar name={current.agency.name} /><div><h2>{current.agency.name}</h2><p className="muted">{current.number} · {current.agency.country || current.agency.city}</p></div><Badge status={current.status}>{pretty(current.status)}</Badge></div>
            <div className="kv"><span>Billing month</span><b>{current.billingMonth}</b><span>Amount</span><b>{money(current.amount, current.currency)}</b><span>Paid</span><b>{money(current.amountPaid, current.currency)}</b><span>Outstanding</span><b>{money(Math.max(0, current.amount - current.amountPaid), current.currency)}</b><span>Due</span><b>{day(current.dueDate)}</b><span>Plan</span><b>{pretty(current.agency.plan)}</b></div>
            <h3>Payment attempts</h3>{(current.attempts || []).length ? current.attempts.map((attempt: any) => <p key={attempt.id}><Badge status={attempt.status}>{pretty(attempt.status)}</Badge> {money(attempt.amount, current.currency)} · {attempt.providerRef}{attempt.failureReason ? ` · ${attempt.failureReason}` : ""}</p>) : <p className="muted">No payment attempt is stored on this invoice.</p>}
            <div className="inline-actions">{session.user.financeAccess && current.status !== "PAID" && <button className="btn gold" onClick={() => act(current.id, "payments", { providerRef: `pay_${Date.now()}`, status: "SUCCESS", amount: Math.max(0, current.amount - current.amountPaid) })}>Record payment</button>}<button className="btn outline" onClick={() => act(current.id, "remind")}>Prepare reminder</button><button className="btn outline" onClick={() => go("agency", current.agency.id)}>View agency</button></div>
          </> : <div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><small>No invoices match this filter.</small></div>}</aside></div>
      </>;
    }}</Gate></>;
}
