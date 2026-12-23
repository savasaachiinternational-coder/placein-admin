"use client";

import { useState } from "react";
import { Head } from "@/components/shared/head";
import { Stat } from "@/components/shared/stat";
import { Badge, EmptyState, Field, Gate, Icons, Metrics, Note, Pager, Select, Table } from "@/components/ui";
import { useQuery } from "@/hooks/use-query";
import { useUrlList } from "@/hooks/use-url-list";
import { api, type Session } from "@/lib/api";
import { day, pretty } from "@/lib/format";
import type { Go } from "@/types/console";

export function Outcomes({ notify, go, session }: { notify: (s: string) => void; go: Go; session: Session }) {
  const staff = session.user.kind === "staff";
  const canCorrect = staff || ["OWNER", "MANAGER"].includes(session.user.role);
  const list = useUrlList(["page"]);
  const page = Number(list.values.page || 1);
  const state = useQuery(list.ready ? `/api/outcomes?page=${page}&pageSize=10` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  const [reason, setReason] = useState("");
  const [picked, setPicked] = useState(0);
  const [nextOutcome, setNextOutcome] = useState("WITHDRAWN");
  async function correct(id: string) {
    if (reason.trim().length < 3) { notify("A reason is required."); return; }
    if (!window.confirm("Save this outcome correction?")) return;
    await api(`/api/outcomes/${id}/correct`, { method: "POST", body: { outcome: nextOutcome, reason } });
    notify("Correction stored. The previous outcome is kept.");
    state.reload();
  }
  return <><Head code={staff ? "08 / 24" : undefined} title={staff ? "Reported property outcomes" : "Outcomes"} sub={staff ? "Outcomes are reported by agencies. Property transactions happen outside PlaceIn. These are not commission records." : "Sold, let and withdrawn results reported for your listings. Transactions happen outside PlaceIn."} />
    <Gate state={view}>{(data) => {
      const rows = data.data || [];
      if (!data.total) return <EmptyState icon="Flag" title="No outcomes reported yet" text={staff ? "Outcomes appear here when an agency marks a listing sold, let or withdrawn." : "When you mark a listing sold, let or withdrawn, the result is recorded here."} action={staff ? undefined : <button className="btn gold" onClick={() => go("properties")}>Go to your listings</button>} />;
      const current = rows[picked] || rows[0];
      return <><Metrics><Stat icon="House" title="Sold" value={data.summary.sold} note="Agency reported" /><Stat icon="KeyRound" title="Let" value={data.summary.let} note="Agency reported" tone="purple" /><Stat icon="Ban" title="Withdrawn" value={data.summary.withdrawn} note="Agency reported" tone="orange" /><Stat icon="Clock" title="Median days" value={data.summary.medianDaysAdvertised || "—"} note="All matching reports" /></Metrics>
        <Note>{data.notice}</Note>
        <div className="split"><div><Table active={picked} columns={["Property", "Agency", "Outcome", "Days advertised", "PlaceIn lead"]} rows={rows.map((row: any) => [<span key={row.id} className="stack-name"><b>{row.property.title}</b><small>{row.property.reference}</small></span>, row.agency.name, <Badge key="o" status={row.outcome}>{pretty(row.outcome)}</Badge>, row.advertisedDays, row.leadAttributedToPlaceIn == null ? "Unknown" : row.leadAttributedToPlaceIn ? "Yes" : "No"])} onRow={setPicked} /><Pager data={data} page={page} setPage={(next) => list.setValue("page", String(next))} /></div>
          <aside className="card rail">{current ? <>
            <div className="panel-head"><div><h2>{current.property.title}</h2><p className="muted">{current.property.reference} · {current.agency.name}</p></div><Badge status={current.outcome}>{pretty(current.outcome)}</Badge></div>
            <div className="kv"><span>Reported</span><b>{day(current.statusDate)}</b><span>Days advertised</span><b>{current.advertisedDays}</b><span>PlaceIn lead</span><b>{current.leadAttributedToPlaceIn == null ? "Unknown" : current.leadAttributedToPlaceIn ? "Yes" : "No"}</b><span>Previous</span><b>{current.correctedFrom || "—"}</b></div>
            <p>{current.note || "No note on this report."}</p>
            <div className="stack">{canCorrect && <><Select value={nextOutcome} set={setNextOutcome} options={["SOLD", "LET", "WITHDRAWN"]} /><Field label="Reason" required><textarea value={reason} maxLength={500} placeholder="Why this outcome is being corrected" onChange={(event) => setReason(event.target.value)} /></Field><button className="btn gold" disabled={reason.trim().length < 3} onClick={() => correct(current.id).catch((error) => notify(error.message))}>Save correction</button></>}<button className="btn outline" onClick={() => go("property", current.property.id)}>View property</button></div>
          </> : <div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><small>No reported outcomes yet.</small></div>}</aside></div>
      </>;
    }}</Gate></>;
}
