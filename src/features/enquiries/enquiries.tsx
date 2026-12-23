"use client";

import { useState } from "react";
import { Head } from "@/components/shared/head";
import { Stat } from "@/components/shared/stat";
import { Avatar, Badge, EmptyState, Gate, Icons, Metrics, Note, Pager, Select, Table, Who } from "@/components/ui";
import { screenLabel } from "@/config/navigation";
import { useQuery } from "@/hooks/use-query";
import { useUrlList } from "@/hooks/use-url-list";
import { api, type Session } from "@/lib/api";
import { pretty, when } from "@/lib/format";
import { medianOf } from "@/lib/metrics";
import type { Go, Notify } from "@/types/console";

export function Enquiries({ countryQuery, session, go, notify }: { notify: Notify; countryQuery: string; session: Session; go: Go }) {
  const staff = session.user.kind === "staff";
  const list = useUrlList(["status", "channel", "unassigned", "page"]);
  const page = Number(list.values.page || 1);
  const [picked, setPicked] = useState(0);
  const state = useQuery(list.ready ? `/api/enquiries?page=${page}&pageSize=8&status=${list.values.status}&channel=${list.values.channel}&unassigned=${list.values.unassigned}${countryQuery ? `&${countryQuery}` : ""}` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  async function markAnswered(id: string) {
    try { await api(`/api/enquiries/${id}`, { method: "PATCH", body: { status: "ANSWERED" } }); notify("Enquiry marked answered."); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not update the enquiry"); }
  }
  return <><Head code={screenLabel(staff, "14", "14")} title={staff ? "Enquiries and connections" : "Enquiries"} sub={staff ? "Monitor leads, agency responses and follow-up. Contact taps, requests and conversations are separate. Private message text is not stored." : "Leads for your agency. Private message text is not stored."} />
    <Gate state={view}>{(data) => {
      const rows = data.data || [];
      const current = rows[picked] || rows[0];
      const summary = data.summary || {};
      const answered = summary.answered ?? rows.filter((row: any) => row.status === "ANSWERED").length;
      const waiting = summary.waiting ?? rows.filter((row: any) => row.responseMinutes == null).length;
      const unassignedCount = summary.unassigned ?? rows.filter((row: any) => !row.agent).length;
      const med = summary.medianResponseMinutes ?? medianOf(rows.map((row: any) => row.responseMinutes));
      const filtered = Boolean(list.values.status || list.values.channel || list.values.unassigned);
      if (!data.total && !filtered) return staff
        ? <EmptyState icon="MessageSquareText" title="No enquiries yet" text="Enquiries appear here when users contact an agency from a listing in the app." />
        : <EmptyState icon="MessageSquareText" title="No enquiries yet" text="Share a listing to get leads. Messages, call requests and contact taps from the app appear here." action={<button className="btn gold" onClick={() => go("properties")}>Go to your listings</button>} />;
      return <>
        <Metrics cols={5}><Stat icon="MessageSquareText" title="Enquiries" value={data.total} note="Matching these filters" /><Stat icon="Users" title="Answered" value={answered} note="Matching these filters" tone="purple" /><Stat icon="Clock" title="Median first response" value={med == null ? "—" : `${med} min`} note="Matching these filters" tone="orange" /><Stat icon="TriangleAlert" title="Waiting" value={waiting} note="No response time yet" tone="red" /><Stat icon="UserRound" title="Unassigned" value={unassignedCount} note="Matching these filters" /></Metrics>
        <Note>Contact taps, call requests and conversations are separate measures. A call-button tap does not confirm a completed call. Conversation content stays private.</Note>
        <div className="filters"><Select label="Status" value={list.values.status} set={(value) => list.setValue("status", value)} options={["", "NEW", "ASSIGNED", "ANSWERED", "UNANSWERED", "CLOSED"]} labels={["All statuses", "New", "Assigned", "Answered", "Unanswered", "Closed"]} /><Select label="Source" value={list.values.channel} set={(value) => list.setValue("channel", value)} options={["", "IN_APP", "CALL_REQUEST", "CONTACT_TAP", "CONVERSATION"]} labels={["All sources", "PlaceIn message", "Call request", "Contact tap", "Conversation"]} /><Select label="Assignment" value={list.values.unassigned} set={(value) => list.setValue("unassigned", value)} options={["", "true"]} labels={["All assignments", "Unassigned only"]} />{(list.values.status || list.values.channel || list.values.unassigned) && <button className="btn ghost sm" onClick={list.clear}>Clear filters</button>}</div>
        <div className="split"><div>
          <Table active={picked} columns={["User", "Property", "Agency / agent", "Channel", "Response", "Status"]} rows={rows.map((row: any) => [<Who key={row.id} name={row.customer?.name} sub={row.summary} />, <span key="p" className="stack-name"><b>{row.property?.title || "—"}</b><small>{row.property?.reference}</small></span>, <span key="a" className="stack-name"><b>{row.agency?.name || "—"}</b><small>{row.agent?.name || "Unassigned"}</small></span>, pretty(row.channel), row.responseMinutes == null ? "Waiting" : `${row.responseMinutes} min`, <Badge key="s" status={row.status}>{pretty(row.status)}</Badge>])} onRow={setPicked} />
          <Pager data={data} page={page} setPage={(value) => list.setValue("page", String(value))} />
        </div>
          <aside className="card rail">{current ? <>
            <div className="panel-head"><Avatar name={current.customer?.name} /><div><h2>{current.customer?.name}</h2><p className="muted">{current.customer?.countryName || "Free user"}</p></div><Badge status={current.status}>{pretty(current.status)}</Badge></div>
            <div className="kv"><span>Property</span><b>{current.property?.title || "—"}</b><span>Reference</span><b>{current.property?.reference || "—"}</b><span>Agency</span><b>{current.agency?.name || "—"}</b><span>Agent</span><b>{current.agent?.name || "Unassigned"}</b><span>Channel</span><b>{pretty(current.channel)}</b><span>Created</span><b>{when(current.createdAt)}</b><span>First response</span><b>{current.responseMinutes == null ? "Waiting" : `${current.responseMinutes} min`}</b></div>
            <Note>{current.privateMessage || "Private message text is not stored."}</Note>
            <div className="stack">{current.property?.id && <button className="btn outline" onClick={() => go("property", current.property.id)}>View property</button>}{staff && current.agency?.id && <button className="btn outline" onClick={() => go("agency", current.agency.id)}>View agency</button>}{staff && current.customer?.id && <button className="btn outline" onClick={() => go("user", current.customer.id)}>View user</button>}<button className="btn gold" onClick={() => markAnswered(current.id)}>Mark answered</button></div>
          </> : <div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><small>No enquiry matches these filters.</small></div>}</aside></div>
        <div className="follow"><section className="card panel"><h3>Waiting</h3><strong>{waiting}</strong><p className="muted">No first response recorded yet.</p></section><section className="card panel"><h3>Unassigned</h3><strong>{unassignedCount}</strong><p className="muted">Leads with no agent.</p></section><section className="card panel"><h3>Answered</h3><strong>{answered}</strong><p className="muted">Marked answered.</p></section></div>
      </>;
    }}</Gate></>;
}
