"use client";

import { useState } from "react";
import { Head } from "@/components/shared/head";
import { Stat } from "@/components/shared/stat";
import { Badge, Field, Gate, Icons, Metrics, Note, Table } from "@/components/ui";
import { useQuery } from "@/hooks/use-query";
import { api } from "@/lib/api";
import { pretty, when } from "@/lib/format";

export function Health({ notify }: { notify: (s: string) => void }) {
  const state = useQuery("/api/platform/health");
  const [openForm, setOpenForm] = useState(false);
  const [form, setForm] = useState({ service: "", severity: "HIGH", summary: "", symptom: "", impact: "" });
  const [busy, setBusy] = useState(false);
  async function create() {
    if (!form.service.trim() || !form.summary.trim() || !form.symptom.trim()) { notify("Service, summary and symptom are required."); return; }
    setBusy(true);
    try { await api("/api/platform/incidents", { method: "POST", body: form }); notify("Incident opened."); setOpenForm(false); setForm({ service: "", severity: "HIGH", summary: "", symptom: "", impact: "" }); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not open the incident"); }
    finally { setBusy(false); }
  }
  async function retry(id: string) {
    const result = await api(`/api/platform/uploads/${id}/retry`, { method: "POST", body: {} });
    notify(result.retried === false ? result.reason : "Retry queued.");
    state.reload();
  }
  return <><Head code="24 / 24" title="Platform health" sub="Monitor services, app stability, uploads and recovery."><button className="btn gold" onClick={() => setOpenForm((open) => !open)}><Icons.TriangleAlert size={16} /> Create incident</button></Head>
    {openForm && <section className="card panel stack"><h2>Open a technical incident</h2><div className="field-grid"><Field label="Service" required><input value={form.service} placeholder="Media processing" onChange={(event) => setForm({ ...form, service: event.target.value })} /></Field><Field label="Summary" required><input value={form.summary} placeholder="Queue delay" onChange={(event) => setForm({ ...form, summary: event.target.value })} /></Field><Field label="Severity" required><select value={form.severity} onChange={(event) => setForm({ ...form, severity: event.target.value })}><option>HIGH</option><option>MEDIUM</option><option>LOW</option></select></Field></div><Field label="Symptom" required><textarea value={form.symptom} placeholder="What is happening?" onChange={(event) => setForm({ ...form, symptom: event.target.value })} /></Field><button className="btn gold" disabled={busy} onClick={() => create()}>{busy ? "Opening…" : "Create incident"}</button></section>}
    <Gate state={state}>{(data) => {
      const incident = (data.incidents || []).find((row: any) => row.status !== "Resolved") || data.incidents?.[0];
      const failed = (data.uploads || []).filter((row: any) => row.status === "FAILED").length;
      const processing = (data.uploads || []).filter((row: any) => row.status === "PROCESSING").length;
      return <>
        <Metrics><Stat icon="CircleCheck" title="Service availability" value={`${data.availability}%`} note="From the service list" tone="green" /><Stat icon="TriangleAlert" title="App errors" value={data.appErrors} note="Recorded occurrences" tone="red" /><Stat icon="CloudUpload" title="Failed uploads" value={data.failedUploads} note="Current queue" tone="orange" /><Stat icon="HeartPulse" title="Open incidents" value={data.openIncidents} note="Not resolved" /></Metrics>
        {incident && <div className="banner">{incident.summary} — {incident.symptom}</div>}
        <div className="split"><section className="card panel"><h2>Service status</h2><Table columns={["Service", "Status", "Response / queue", "Updated"]} rows={data.services.map((row: any) => [row.name, <Badge key={row.id} status={row.status}>{pretty(row.status)}</Badge>, row.detail, when(row.updatedAt)])} /></section>
          <aside className="card panel incident">{incident ? <><h2>Active technical incident</h2><div className="panel-head"><b>{incident.reference} · {incident.summary}</b><span className="inline-actions"><Badge status={incident.status}>{pretty(incident.status)}</Badge><Badge status={incident.severity}>{pretty(incident.severity)}</Badge></span></div><div className="kv"><span>Assigned to</span><b>{incident.assignee || "—"}</b><span>Started</span><b>{when(incident.openedAt)}</b><span>Support ticket</span><b>{incident.ticketNumber || "—"}</b><span>Upload</span><b>{incident.uploadReference || "—"}</b><span>Symptom</span><b>{incident.symptom}</b><span>Impact</span><b>{incident.impact}</b></div></> : <div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><small>No open incident.</small></div>}</aside></div>
        <div className="grid three"><section className="card panel"><h2>Recent app errors</h2><Table columns={["Reference", "Platform", "Category", "Count"]} rows={data.errors.map((row: any) => [row.reference, `${row.platform} ${row.appVersion}`, row.category, row.occurrences])} /></section>
          <section className="card panel"><h2>Upload and processing</h2><p className="muted">{data.uploads.length} shown · {failed} failed · {processing} processing</p>{data.uploads.map((row: any) => <div className="list-row" key={row.id}><span className="stack-name"><b>{row.reference}</b><small>{row.detail}</small></span><Badge status={row.status}>{pretty(row.status)}</Badge>{row.progress > 0 && <span className="progress" style={{ width: 80 }}><i style={{ width: `${row.progress}%` }} /></span>}{row.retryEligible && <button className="btn outline sm" onClick={() => retry(row.id).catch((error) => notify(error.message))}>Retry</button>}</div>)}</section>
          <section className="card panel"><h2>Backups and recovery</h2>{data.backups.map((row: any) => <div className="list-row" key={row.id}><b>{row.label}</b><Badge status={row.ok ? "ACTIVE" : "FAILED"}>{row.value}</Badge></div>)}</section></div>
        <Note>{data.notice} Administrative actions are audited.</Note>
      </>;
    }}</Gate></>;
}
