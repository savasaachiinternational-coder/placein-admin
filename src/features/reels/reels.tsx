"use client";

import { useState } from "react";
import { Head } from "@/components/shared/head";
import { Badge, Gate, Icons, Pager, Who } from "@/components/ui";
import { screenLabel } from "@/config/navigation";
import { useQuery } from "@/hooks/use-query";
import { useSettled } from "@/hooks/use-settled";
import { useUrlList } from "@/hooks/use-url-list";
import type { Session } from "@/lib/api";
import { pretty } from "@/lib/format";
import type { Go } from "@/types/console";

export function Reels({ go, session }: { go: Go; session: Session }) {
  const staff = session.user.kind === "staff";
  const list = useUrlList(["q", "page"]);
  const search = useSettled(list.values.q, list.ready);
  const page = Number(list.values.page || 1);
  const [playing, setPlaying] = useState<any>(null);
  const state = useQuery(list.ready ? `/api/reels?page=${page}&pageSize=${staff ? 6 : 12}&q=${encodeURIComponent(search)}` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  return <><Head code={screenLabel(staff, "08", "09")} title={staff ? "Reels and videos" : "Reels library"} sub="Upload a video, link one of your listings, and add a caption. The same reel shows in the app.">
    {staff && <button className="btn outline" onClick={() => go("approvals")}>Review flagged media</button>}
    <button className="btn gold" onClick={() => go("upload")}><Icons.Plus size={16} /> Upload reel</button>
  </Head>
    <div className="filters"><input aria-label="Search reels" value={list.values.q} placeholder="Search by caption, property or agent" onChange={(event) => list.setValue("q", event.target.value)} />{list.values.q && <button className="btn ghost sm" onClick={list.clear}>Clear filters</button>}</div>
    <Gate state={view}>{(data) => <><div className="reel-grid">{data.data.map((row: any) => <article className="card reel-card" key={row.id}><div className="reel-cover" style={{ backgroundImage: `url(${row.coverUrl})` }}><button className="play" type="button" aria-label={`Play ${row.caption || "reel"}`} onClick={() => row.videoUrl ? setPlaying(row) : undefined}><Icons.Play size={16} /></button><Badge status={row.publication}>{pretty(row.publication)}</Badge></div><div className="pad"><h3>{row.caption}</h3><p>{row.property?.title || "No property"} · {row.agency?.name}</p><div className="media-metrics"><span><b>{Number(row.plays || 0).toLocaleString()}</b> Plays</span><span><b>{row.likes}</b> Likes</span><span><b>{row.saves}</b> Saves</span><span><b>{row.completionRate == null ? "—" : `${Math.round(Number(row.completionRate) <= 1 ? Number(row.completionRate) * 100 : Number(row.completionRate))}%`}</b> Completion</span><span><b>{row.watchTimeSec ? `${Math.round(Number(row.watchTimeSec) / 60)}m` : "—"}</b> Watch</span><span><b>{row.enquiries || 0}</b> Enquiries</span></div><div className="inline-actions"><Who name={row.agent?.name || row.agency?.name} /><Badge status={row.processing}>{pretty(row.processing)}</Badge><button className="btn outline sm" onClick={() => go("upload", row.id)}>Edit</button></div>{staff && row.processing !== "READY" && row.processing !== "COMPLETE" && <div className="warning"><Icons.TriangleAlert size={16} /><span>Check resolution and quality before this can be published.</span></div>}</div></article>)}</div><Pager data={data} page={page} setPage={(next) => list.setValue("page", String(next))} /></>}</Gate>
    {playing && <div className="reel-lightbox" onClick={() => setPlaying(null)}><video src={playing.videoUrl} poster={playing.coverUrl} controls autoPlay playsInline onClick={(event) => event.stopPropagation()} /></div>}
  </>;
}
