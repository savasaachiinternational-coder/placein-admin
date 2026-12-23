"use client";

import { useState } from "react";
import { Head } from "@/components/shared/head";
import { Stat } from "@/components/shared/stat";
import { Badge, ConfirmDialog, Gate, Icons, Metrics, Pager, Thumb } from "@/components/ui";
import { screenLabel } from "@/config/navigation";
import { useQuery } from "@/hooks/use-query";
import { useUrlList } from "@/hooks/use-url-list";
import { api, type Session } from "@/lib/api";
import { pretty } from "@/lib/format";
import type { Go } from "@/types/console";

export function Moderation({ notify, session, go }: { notify: (s: string) => void; session: Session; go: Go }) {
  const staff = session.user.kind === "staff";
  const list = useUrlList(["queue", "page"]);
  const queue = list.values.queue;
  const page = Number(list.values.page || 1);
  const state = useQuery(list.ready ? `/api/moderation?page=${page}&pageSize=20&decision=PENDING&queue=${queue}` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  const [reason, setReason] = useState("");
  const [current, setCurrent] = useState<any>(null);
  const [pending, setPending] = useState("");
  const [busy, setBusy] = useState(false);
  async function decide(id: string, decision: string) {
    if (reason.trim().length < 3) { notify("Add a decision note before continuing."); return; }
    setBusy(true);
    try { await api(`/api/moderation/${id}/decide`, { method: "POST", body: { decision, reason } }); notify(`${pretty(decision)} recorded.`); setCurrent(null); setPending(""); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Decision failed"); }
    finally { setBusy(false); }
  }
  const queueCount = (name: string) => state.data?.queues?.find((row: any) => row.queue === name)?.count ?? 0;
  const blocked = current?.queue === "QUALITY_FAILURE";
  const canDecide = staff || session.user.role === "OWNER" || session.user.role === "MANAGER";
  const tabs = staff
    ? [["", "All"], ["AGENCY_VERIFICATION", "Agencies"], ["CONTENT_REVIEW", "Listings"], ["QUALITY_FAILURE", "Missing photos"], ["USER_REPORT", "Reports"], ["APPEAL", "Appeals"]]
    : [["", "All"], ["CONTENT_REVIEW", "Listings"], ["QUALITY_FAILURE", "Missing photos"]];
  return <>    <Head code={screenLabel(staff, "15", "10")} title={staff ? "Approvals and moderation" : "Approval queue"} sub={staff ? "Review listings waiting to go live, agency applications and reports. A listing with no photos cannot be approved." : "Listings from your agency that are waiting to go live. A listing with no photos cannot be approved."} />
    <Metrics>{staff && <Stat icon="Users" title="Agency applications" value={queueCount("AGENCY_VERIFICATION")} note="Waiting for verification" tone="purple" />}<Stat icon="Image" title="Listings to review" value={queueCount("CONTENT_REVIEW")} note="Photos are attached" /><Stat icon="TriangleAlert" title="Missing photos" value={queueCount("QUALITY_FAILURE")} note="Cannot be approved" tone="red" />{staff && <Stat icon="Flag" title="Reports" value={queueCount("USER_REPORT") + queueCount("APPEAL")} note="Open reports" tone="orange" />}</Metrics>
    <div className="tabs">{tabs.map(([item, label]) => <button key={label} className={queue === item ? "selected" : ""} onClick={() => { list.setValue("queue", item); setCurrent(null); }}>{label}{item && <em> {queueCount(item)}</em>}</button>)}</div>
    <Gate state={view}>{(data) => {
      const visible = data.data || [];
      return <><div className="approval"><section className="review-list card">{visible.map((row: any) => <button key={row.id} className={current?.id === row.id ? "selected-item" : ""} onClick={() => setCurrent(row)}>{row.coverUrl && <Thumb url={row.coverUrl} />}<p><b>{row.subject}</b><small>{pretty(row.queue)} · {row.agency?.name || "No agency"} · {row.reason}</small></p><Badge status={row.priority === "HIGH" || row.priority === "High" ? "HIGH" : "ACTIVE"}>{pretty(row.priority)}</Badge></button>)}{!visible.length && <div className="empty">Nothing is waiting in this queue.</div>}</section>
      <section className="review-detail card">{current ? <><div className="panel-head">{current.coverUrl && <Thumb url={current.coverUrl} />}<div><h2>{current.subject}</h2><p className="muted">{pretty(current.queue)} · {current.agency?.name || "No agency"}</p></div><Badge status={current.priority === "HIGH" || current.priority === "High" ? "HIGH" : "ACTIVE"}>{pretty(current.priority)}</Badge></div><div className="kv"><span>Why it is here</span><b>{current.reason}</b><span>Record</span><b>{pretty(current.entityType)}</b></div>{current.queue === "AGENCY_VERIFICATION" && <div className="kv"><span>Contact</span><b>{current.contactName || "—"}</b><span>Email</span><b>{current.email || "—"}</b><span>Phone</span><b>{current.phone || "—"}</b><span>Website</span><b>{current.website || "—"}</b><span>City</span><b>{current.city || "—"}</b><span>Address</span><b>{current.address || "—"}</b><span>Company number</span><b>{current.companyNumber || "—"}</b></div>}{current.documentUrls?.length > 0 && <div className="stack">{current.documentUrls.map((url: string) => <a key={url} className="btn outline sm" href={url} target="_blank" rel="noreferrer">Open document</a>)}</div>}{current.description && <p>{current.description}</p>}{blocked && <div className="error-box">This listing has no photos. Ask the agency to add photos before it can be approved.</div>}<label>Decision note<textarea value={reason} onChange={(event) => setReason(event.target.value)} /></label><div className="inline-actions">{canDecide && <><button className="btn gold" disabled={blocked} onClick={() => decide(current.id, "APPROVED")}>Approve</button><button className="btn outline" onClick={() => decide(current.id, "CHANGES_REQUESTED")}>Request changes</button><button className="btn outline" onClick={() => setPending("REJECTED")}>Reject</button>{staff && <button className="btn danger" onClick={() => setPending("TAKEN_DOWN")}>Take down</button>}</>}{current.entityType === "Property" && <button className="btn outline" onClick={() => go("property", current.entityId)}>Open property</button>}{staff && current.agency?.id && <button className="btn outline" onClick={() => go("agency", current.agency.id)}>Open agency</button>}</div><p className="muted">The decision, reviewer and note are stored.</p></> : <div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><small>Select an item to approve it, send it back, or reject it.</small></div>}</section></div>;
      <Pager data={data} page={page} setPage={(next) => list.setValue("page", String(next))} /></>
    }}</Gate>
    {pending && current && <ConfirmDialog title={`${pretty(pending)} this item?`} body={current.subject} reason={reason} onReason={setReason} danger busy={busy} confirmLabel={pretty(pending)} onCancel={() => setPending("")} onConfirm={() => decide(current.id, pending)} />}
  </>;
}
