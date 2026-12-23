"use client";

import { useState } from "react";
import { Head } from "@/components/shared/head";
import { Stat } from "@/components/shared/stat";
import { Avatar, Badge, Field, Icons, Metrics, Note, Pager, Select } from "@/components/ui";
import { useQuery } from "@/hooks/use-query";
import { useSettled } from "@/hooks/use-settled";
import { useUrlList } from "@/hooks/use-url-list";
import { api, type Session } from "@/lib/api";
import { pretty, when } from "@/lib/format";
import { requiredText } from "@/lib/validation";
import type { Go } from "@/types/console";

export function Tickets({ notify, session, go }: { notify: (s: string) => void; session: Session; go: Go }) {
  const filters = useUrlList(["q", "status", "category", "page"]);
  const search = useSettled(filters.values.q, filters.ready);
  const page = Number(filters.values.page || 1);
  const [current, setCurrent] = useState("");
  const [composer, setComposer] = useState("reply");
  const [showForm, setShowForm] = useState(false);
  const [ticketForm, setTicketForm] = useState({ subject: "", category: "GENERAL", body: "" });
  const list = useQuery(filters.ready ? `/api/tickets?page=${page}&pageSize=20&status=${filters.values.status}&category=${filters.values.category}&q=${encodeURIComponent(search)}` : null);
  const detail = useQuery(current ? `/api/tickets/${current}` : null);
  const [body, setBody] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(path: string, text: string) {
    try { await api(`/api/tickets/${current}/${path}`, { method: "POST", body: { body: text } }); notify(path === "notes" ? "Internal note saved. It is not sent to the customer." : "Reply saved."); detail.reload(); list.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not save"); }
  }
  async function createTicket() {
    if (requiredText(ticketForm.subject, "Subject") || requiredText(ticketForm.body, "Message", 3)) { notify("Subject and message are required."); return; }
    setBusy(true);
    try {
      const row = await api("/api/tickets", { method: "POST", body: { ...ticketForm, requesterType: "AGENCY", priority: "NORMAL" } });
      notify("Support ticket opened.");
      setShowForm(false);
      setTicketForm({ subject: "", category: "GENERAL", body: "" });
      setCurrent(row.id);
      list.reload();
    } catch (error) { notify(error instanceof Error ? error.message : "Could not open the ticket"); }
    finally { setBusy(false); }
  }
  const rows = list.data?.data || [];
  const summary = list.data?.summary || {};
  const open = summary.open ?? 0;
  const waiting = summary.waiting ?? 0;
  const technical = summary.technical ?? 0;
  const high = summary.high ?? 0;
  const categories = ["", "GENERAL", "BILLING", "LISTING", "TECHNICAL", "ACCOUNT"];
  const ticketLoading = !filters.ready || list.loading;
  return <><Head code="20 / 24" title="Support" sub={session.user.role === "MAINTENANCE" ? "Technical cases only. Internal notes stay off the customer thread." : "Support agencies and free users, with clear ownership and case history."}><button className="btn gold" onClick={() => setShowForm((open) => !open)}><Icons.Plus size={16} /> New ticket</button></Head>
    {showForm && <section className="card panel stack"><h2>Open a support ticket</h2><div className="field-grid"><Field label="Subject" required><input value={ticketForm.subject} placeholder="Video still processing" onChange={(event) => setTicketForm({ ...ticketForm, subject: event.target.value })} /></Field><Field label="Category" required><Select value={ticketForm.category} set={(value) => setTicketForm({ ...ticketForm, category: value })} options={["GENERAL", "BILLING", "LISTING", "TECHNICAL", "ACCOUNT"]} /></Field></div><Field label="Message" required><textarea value={ticketForm.body} placeholder="What needs help?" onChange={(event) => setTicketForm({ ...ticketForm, body: event.target.value })} /></Field><button className="btn gold" disabled={busy} onClick={createTicket}>{busy ? "Opening…" : "Open ticket"}</button></section>}
    <Metrics><Stat icon="MessageSquareText" title="Open" value={open} note={`${list.data?.total ?? "—"} tickets`} /><Stat icon="Clock" title="Awaiting customer" value={waiting} note="Waiting on a reply" tone="orange" /><Stat icon="Wrench" title="Technical" value={technical} note="Category or subject" tone="purple" /><Stat icon="TriangleAlert" title="High priority" value={high} note="Needs attention" tone="red" /></Metrics>
    <div className="filters"><input aria-label="Search tickets" value={filters.values.q} placeholder="Search ticket, agency or person" onChange={(event) => filters.setValue("q", event.target.value)} /><Select label="Category" value={filters.values.category} set={(value) => filters.setValue("category", value)} options={categories} labels={categories.map((item) => item || "All categories")} />{(filters.values.q || filters.values.category || filters.values.status) && <button className="btn ghost sm" onClick={filters.clear}>Clear filters</button>}</div>
    <div className="tabs">{[["", "All tickets"], ["OPEN", "Open"], ["ASSIGNED", "Assigned"], ["AWAITING_CUSTOMER", "Waiting"], ["RESOLVED", "Resolved"]].map(([item, label]) => <button key={label} className={filters.values.status === item ? "selected" : ""} onClick={() => filters.setValue("status", item)}>{label}</button>)}</div>
    <div className="list-layout"><section className="card list">{rows.map((row: any) => <button key={row.id} className={current === row.id ? "selected-item list-row compact" : "list-row compact"} onClick={() => setCurrent(row.id)}><Avatar name={row.agency?.name || row.user?.name} /><div><b>{row.number} · {row.subject}</b><small>{row.agency?.name || row.user?.name || "User"} · {row.category} · {row.assignee?.name || "Unassigned"}</small></div><Badge status={row.status}>{pretty(row.status)}</Badge></button>)}{ticketLoading && <p>Loading records…</p>}{list.error && <div className="error-box">{list.error}</div>}{!ticketLoading && !rows.length && <div className="empty">No tickets in this view.</div>}</section>
      <section className="card panel">{detail.data ? <>
        <div className="panel-head"><div><h2>{detail.data.number} — {detail.data.subject}</h2><p className="muted">{detail.data.agency?.name || detail.data.freeUser?.name || "User"} · {detail.data.category} · {detail.data.assignee?.name || "Unassigned"}</p></div><span className="inline-actions"><Badge status={detail.data.status}>{pretty(detail.data.status)}</Badge><Badge status={detail.data.priority}>{pretty(detail.data.priority)}</Badge></span></div>
        <div className="thread">{detail.data.messages.map((message: any) => <div className="bubble" key={message.id}><b>{message.authorName}</b> <small>{when(message.createdAt)}</small><p>{message.body}</p></div>)}{(detail.data.notes || []).map((item: any) => <div className="bubble internal" key={item.id}><b>{item.authorName}</b> <small>Internal note — not visible to the customer · {when(item.createdAt)}</small><p>{item.body}</p></div>)}</div>
        <div className="tabs"><button className={composer === "reply" ? "selected" : ""} onClick={() => setComposer("reply")}>Customer reply</button>{session.user.kind === "staff" && <button className={composer === "note" ? "selected" : ""} onClick={() => setComposer("note")}>Internal note</button>}</div>
        {composer === "reply" ? <div className="stack"><textarea value={body} placeholder="Reply the customer will see" onChange={(event) => setBody(event.target.value)} /><button className="btn gold" disabled={!body.trim()} onClick={() => send("messages", body)}>Send reply</button></div> : <div className="stack"><textarea value={note} placeholder="Internal note. This is not sent to the customer." onChange={(event) => setNote(event.target.value)} /><button className="btn outline" disabled={!note.trim()} onClick={() => send("notes", note)}>Save internal note</button></div>}
        <div className="inline-actions">{detail.data.agency?.id && <button className="btn outline" onClick={() => go("agency", detail.data.agency.id)}>View agency</button>}<button className="btn outline" onClick={() => go("health")}>Open platform health</button></div>
      </> : <div className="empty"><span className="empty-ico"><Icons.LifeBuoy size={24} /></span><b>Select a ticket</b><small>Internal notes stay off the customer thread.</small></div>}</section></div>
    <Pager data={list.data} page={page} setPage={(value) => filters.setValue("page", String(value))} />
    <Note>Internal notes are separate from customer replies. Technical staff only see the cases their role allows.</Note></>;
}
