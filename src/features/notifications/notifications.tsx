"use client";

import { useState } from "react";
import { Head } from "@/components/shared/head";
import { Stat } from "@/components/shared/stat";
import { Badge, ConfirmDialog, Field, Gate, Icons, Metrics, Note, Select, Table, Tabs } from "@/components/ui";
import { useQuery } from "@/hooks/use-query";
import { api } from "@/lib/api";
import { day, pretty, when } from "@/lib/format";
import { requiredText } from "@/lib/validation";

export function Notifications({ notify }: { notify: (s: string) => void }) {
  const templates = useQuery("/api/platform/templates");
  const announcements = useQuery("/api/platform/announcements?pageSize=10");
  const live = useQuery("/api/platform/notifications");
  const [tab, setTab] = useState("Templates");
  const [selected, setSelected] = useState<any>(null);
  const [draftTemplate, setDraftTemplate] = useState({ subject: "", body: "" });
  const [form, setForm] = useState({ title: "", body: "", channel: "EMAIL", audience: "" });
  const [preview, setPreview] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [pendingSend, setPendingSend] = useState<any>(null);
  function choose(row: any) { setSelected(row); setDraftTemplate({ subject: row.subject, body: row.body }); }
  async function saveTemplate() {
    if (!selected) return;
    await api(`/api/platform/templates/${selected.id}`, { method: "PATCH", body: draftTemplate });
    notify("Template saved.");
    templates.reload();
  }
  async function draft() {
    if (requiredText(form.title, "Title") || requiredText(form.body, "Message", 3) || requiredText(form.audience, "Audience")) { notify("Title, message and audience are required."); return; }
    setBusy(true);
    try {
      const row = await api("/api/platform/announcements", { method: "POST", body: form });
      setPreview(row.preview);
      notify("Preview ready. Nothing has been sent.");
      announcements.reload();
    } finally { setBusy(false); }
  }
  async function send(id: string) {
    setBusy(true);
    try { await api(`/api/platform/announcements/${id}/send`, { method: "POST", body: {} }); notify("Announcement sent into the app inbox."); setPendingSend(null); announcements.reload(); live.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not send"); }
    finally { setBusy(false); }
  }
  const sent = announcements.data?.data || [];
  const delivered = sent.reduce((sum: number, row: any) => sum + Number(row.delivered || 0), 0);
  const failed = sent.reduce((sum: number, row: any) => sum + Number(row.failed || 0), 0);
  return <><Head code="23 / 24" title="Notifications and announcements" sub="Manage templates, audience preferences and message delivery. Preview a message before it is sent." />
    <Metrics><Stat icon="Send" title="Announcements" value={announcements.data?.total ?? "—"} note="Stored drafts and sends" /><Stat icon="CircleCheck" title="Delivered" value={delivered.toLocaleString()} note="Recorded deliveries" tone="green" /><Stat icon="TriangleAlert" title="Delivery failures" value={failed.toLocaleString()} note="Recorded failures" tone="red" /><Stat icon="FileText" title="Templates" value={templates.data?.length ?? "—"} note="Reusable messages" tone="purple" /></Metrics>
    <Note>Delivered means the provider accepted the message. PlaceIn does not track whether a person opened it.</Note>
    <Tabs items={["Templates", "Announcements", "App inbox", "Delivery log"]} value={tab} onChange={setTab} />
    {tab === "Templates" && <Gate state={templates}>{(rows) => <div className="split"><div><Table active={rows.findIndex((row: any) => row.id === selected?.id)} columns={["Template", "Channel", "Status", "Updated"]} rows={rows.map((row: any) => [row.subject, pretty(row.channel), <Badge key={row.id} status={row.enabled ? "ACTIVE" : "DRAFT"}>{row.enabled ? "Enabled" : "Off"}</Badge>, day(row.updatedAt)])} onRow={(index) => choose(rows[index])} /></div>
      <aside className="card rail">{selected ? <div className="stack"><h2>Edit template</h2><label>Title<input value={draftTemplate.subject} onChange={(event) => setDraftTemplate({ ...draftTemplate, subject: event.target.value })} /></label><label>Message<textarea value={draftTemplate.body} onChange={(event) => setDraftTemplate({ ...draftTemplate, body: event.target.value })} /></label><div className="phone"><small>PlaceIn · now</small><div className="card"><b>{draftTemplate.subject}</b><p>{draftTemplate.body}</p></div></div><button className="btn gold" onClick={() => saveTemplate().catch((error) => notify(error.message))}>Save template</button></div> : <div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><small>Select a template to edit the title, body and mobile preview.</small></div>}</aside></div>}</Gate>}
    {tab === "Announcements" && <section className="card panel stack"><h2>Announcement draft</h2><Field label="Title" required><input value={form.title} placeholder="Processing update" onChange={(event) => setForm({ ...form, title: event.target.value })} /></Field><Field label="Message" required><textarea value={form.body} placeholder="What should people know?" onChange={(event) => setForm({ ...form, body: event.target.value })} /></Field><div className="filters"><Select value={form.channel} set={(channel) => setForm({ ...form, channel })} options={["EMAIL", "PUSH", "IN_APP"]} /><input aria-label="Audience" value={form.audience} placeholder="All agencies" onChange={(event) => setForm({ ...form, audience: event.target.value })} /><button className="btn gold" disabled={busy} onClick={() => draft().catch((error) => notify(error.message))}>{busy ? "Working…" : "Preview message"}</button></div>{preview && <div className="notice"><b>{preview.subject}</b><p>{preview.body}</p><small>{preview.disclaimer}</small></div>}<Note>Review the announcement before sending. Eligible people still follow their own notification preferences.</Note></section>}
    {tab === "App inbox" && <Gate state={live}>{(rows) => <Table columns={["When", "Person", "Type", "Message", "Read"]} rows={(rows || []).map((row: any) => [when(row.createdAt), row.user?.name || "—", pretty(row.type), <span key={row.id} className="stack-name"><b>{row.title}</b><small>{row.body}</small></span>, row.readAt ? "Read" : "Unread"])} />}</Gate>}
    {tab === "Delivery log" && <Gate state={announcements}>{(data) => <Table columns={["Message", "Channel", "Audience", "Status", "Delivered", "Failed", ""]} rows={data.data.map((row: any) => [row.title, pretty(row.channel), row.audience, <Badge key={row.id} status={row.status}>{pretty(row.status)}</Badge>, row.delivered, row.failed, row.status === "SENT" ? "Sent" : <button key="s" className="btn outline sm" onClick={() => setPendingSend(row)}>Send</button>])} />}</Gate>}
    {pendingSend && <ConfirmDialog title={`Send “${pendingSend.title}”?`} body={`This goes to ${pendingSend.audience} by ${pretty(pendingSend.channel)}.`} confirmLabel="Send announcement" busy={busy} onCancel={() => setPendingSend(null)} onConfirm={() => send(pendingSend.id)} />}
  </>;
}
