"use client";

import { useState } from "react";
import { Head } from "@/components/shared/head";
import { Stat } from "@/components/shared/stat";
import { Avatar, Badge, EmptyState, Gate, Icons, Metrics, Note, Pager, Table, Who } from "@/components/ui";
import { useQuery } from "@/hooks/use-query";
import { useUrlList } from "@/hooks/use-url-list";
import { api, type Session } from "@/lib/api";
import { money, pretty, when } from "@/lib/format";
import type { Go } from "@/types/console";

export function Offers({ notify, go, session }: { notify: (s: string) => void; go: Go; session: Session }) {
  const staff = session.user.kind === "staff";
  const list = useUrlList(["page"]);
  const page = Number(list.values.page || 1);
  const state = useQuery(list.ready ? `/api/offers?page=${page}&pageSize=10` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  const [picked, setPicked] = useState(0);
  async function setStatus(id: string, status: string) {
    if ((status === "DECLINED" || status === "WITHDRAWN") && !window.confirm(`Mark this offer ${pretty(status).toLowerCase()}?`)) return;
    const result = await api(`/api/offers/${id}`, { method: "PATCH", body: { status, reason: `Marked ${status}` } });
    notify(result.note || "Offer updated.");
    state.reload();
  }
  return <><Head code={staff ? "13 / 24" : undefined} title={staff ? "Buyer activity and offers" : "Offers"} sub={staff ? "Track property-seeker actions and agency responses. An accepted offer does not mark the property sold." : "Offers buyers made on your listings. Accepting an offer does not mark the property sold."} />
    <Gate state={view}>{(data) => {
      const rows = data.data || [];
      if (!data.total) return <EmptyState icon="CircleDollarSign" title="No offers yet" text={staff ? "Offers appear here when buyers make one on a listing in the app." : "When a buyer makes an offer on one of your listings in the app, it appears here for you to acknowledge, accept or decline."} />;
      const current = rows[picked] || rows[0];
      const summary = data.summary || {};
      const count = (status: string) => rows.filter((row: any) => row.status === status).length;
      const submitted = summary.submitted ?? count("SUBMITTED");
      const acknowledged = summary.acknowledged ?? count("ACKNOWLEDGED");
      const accepted = summary.accepted ?? count("ACCEPTED");
      const closed = (summary.declined ?? count("DECLINED")) + (summary.withdrawn ?? count("WITHDRAWN"));
      const acceptedListed = summary.acceptedStillListed ?? rows.filter((row: any) => row.status === "ACCEPTED" && row.property?.status !== "SOLD").length;
      const full = Boolean(data.summary);
      return <>
        <Metrics><Stat icon="FileText" title="Offers" value={data.total} note="All offers" /><Stat icon="Clock" title="Submitted" value={submitted} note={full ? "All offers" : "Loaded records"} tone="orange" /><Stat icon="CircleCheck" title="Acknowledged" value={acknowledged} note={full ? "All offers" : "Loaded records"} tone="green" /><Stat icon="BadgeCheck" title="Accepted" value={accepted} note="Does not mark the home sold" tone="purple" /></Metrics>
        <Note>{current?.rule || "Accepting an offer does not mark the property sold. PlaceIn does not complete the purchase."}</Note>
        <div className="split"><div><Table active={picked} columns={["User", "Property", "Amount", "Property status", "Offer"]} rows={rows.map((row: any) => [<Who key={row.id} name={row.user?.name} />, <span key="p" className="stack-name"><b>{row.property?.title}</b><small>{row.property?.reference}</small></span>, money(row.amount, row.currency), <Badge key="ps" status={row.property?.status}>{pretty(row.property?.status)}</Badge>, <Badge key="os" status={row.status}>{pretty(row.status)}</Badge>])} onRow={setPicked} /><Pager data={data} page={page} setPage={(next) => list.setValue("page", String(next))} /></div>
          <aside className="card rail">{current ? <>
            <div className="panel-head"><Avatar name={current.user?.name} /><div><h2>{current.user?.name}</h2><p className="muted">Free account</p></div><Badge status={current.status}>{pretty(current.status)}</Badge></div>
            <div className="kv"><span>Property</span><b>{current.property?.title}</b><span>Reference</span><b>{current.property?.reference || "—"}</b><span>Offer</span><b>{money(current.amount, current.currency)}</b><span>Property status</span><b>{pretty(current.property?.status)}</b><span>Submitted</span><b>{when(current.createdAt)}</b></div>
            <label>Offer status<select value={current.status} onChange={(event) => setStatus(current.id, event.target.value).catch((error) => notify(error.message))}>{["SUBMITTED", "ACKNOWLEDGED", "ACCEPTED", "DECLINED", "WITHDRAWN"].map((status) => <option key={status} value={status}>{pretty(status)}</option>)}</select></label>
            <div className="stack" style={{ marginTop: 10 }}><button className="btn outline" onClick={() => go("user", current.user.id)}>View user</button><button className="btn outline" onClick={() => go("property", current.property.id)}>View property</button></div>
            <Note>No completed purchase is recorded here. An accepted offer is not a sold property.</Note>
          </> : <div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><small>No offers yet.</small></div>}</aside></div>
        <div className="follow"><section className="card panel"><h3>Awaiting response</h3><strong>{submitted}</strong><p className="muted">Offers still marked submitted.</p></section><section className="card panel"><h3>Declined or withdrawn</h3><strong>{closed}</strong><p className="muted">Closed without acceptance.</p></section><section className="card panel"><h3>Accepted, still listed</h3><strong>{acceptedListed}</strong><p className="muted">Acceptance does not change the listing to sold.</p></section></div>
      </>;
    }}</Gate></>;
}
