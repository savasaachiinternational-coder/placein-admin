"use client";

import { useState } from "react";
import { Head } from "@/components/shared/head";
import { PickFirst } from "@/components/shared/pick-first";
import { Stat } from "@/components/shared/stat";
import { Badge, Gate, Icons, Metrics, Select, Table, Thumb, Who } from "@/components/ui";
import { screenLabel } from "@/config/navigation";
import { useQuery } from "@/hooks/use-query";
import { api, type Session, uploadFile } from "@/lib/api";
import { money, pretty, when } from "@/lib/format";
import type { Go } from "@/types/console";

export function PropertyDetail({ id, go, notify, session }: { id: string; go: Go; notify: (s: string) => void; session: Session }) {
  const state = useQuery(id ? `/api/properties/${id}` : null);
  const [reason, setReason] = useState("Owner confirmed the change.");
  const [status, setStatus] = useState("SOLD");
  const [lead, setLead] = useState("unknown");
  const [active, setActive] = useState(0);
  async function act(path: string, body: unknown) {
    try { await api(path, { method: "POST", body }); notify("Saved. The activity history has a new entry."); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not save"); }
  }
  if (!id) return <PickFirst path="/api/properties?pageSize=1" go={(value) => go("property", value)} label="property" />;
  const photos = (rowPhotos: any[]) => rowPhotos || [];
  return <Gate state={state}>{(row) => {
    const gallery = photos(row.photos);
    const cover = gallery[active]?.url || row.coverUrl || gallery[0]?.url;
    async function savePhotos(next: any[]) {
      await api(`/api/properties/${row.id}`, { method: "PATCH", body: { imageUrls: next.map((photo) => photo.url), imageMeta: next.map((photo) => ({ url: photo.url, width: photo.width, height: photo.height })) } });
      notify("Photos updated.");
      setActive(0);
      state.reload();
    }
    return <>
    <Head code={screenLabel(session.user.kind === "staff", "07", "07")} title="Property details and activity" sub="Manage property information, media, status and activity." crumb={<div className="crumb"><button onClick={() => go("properties")}>Properties</button> · {row.title}</div>}>
      <Badge status={row.status}>{pretty(row.status)}</Badge><Badge status={row.publication}>{pretty(row.publication)}</Badge>
      <button className="btn outline" onClick={() => go("wizard", row.id)}><Icons.Pencil size={14} /> Edit listing</button>
      <button className="btn outline" onClick={() => act(`/api/properties/${row.id}/publication`, { publication: row.publication === "LIVE" ? "UNPUBLISHED" : "LIVE", reason })}>{row.publication === "LIVE" ? "Unpublish" : "Publish"}</button>
      <button className="btn gold" onClick={() => act(`/api/properties/${row.id}/status`, { status, reason, leadAttributedToPlaceIn: lead === "unknown" ? undefined : lead === "yes" })}>Save outcome</button>
    </Head>
    <div className="grid two">
      {cover ? <div className="hero-gallery"><div className="main" style={{ backgroundImage: `url(${cover})` }} />{gallery.length > 1 && <div className="side">{gallery.map((photo: any, index: number) => <button key={photo.id} type="button" className={index === active ? "on" : ""} style={{ backgroundImage: `url(${photo.url})`, border: index === active ? "2px solid var(--gold)" : "0" }} onClick={() => setActive(index)} />)}{gallery.length < 2 && <i style={{ backgroundImage: `url(${cover})` }} />}</div>}</div> : <div className="hero-gallery empty-gallery"><span className="empty-ico"><Icons.ImageOff size={26} /></span><b>No photos yet</b><small>Add photos of at least 1600×1200 before this listing can be published.</small></div>}
      <section className="card panel"><div className="panel-head"><h2>{row.title}</h2><Badge status={row.listingType}>{row.listingType === "RENT" ? "For rent" : "For sale"}</Badge></div><p className="muted">{row.reference} · {row.area}, {row.city}, {row.countryName}</p><h1 style={{ margin: "8px 0" }}>{money(row.price, row.currency)}</h1><div className="kv"><span>Category</span><b>{row.propertyType || "—"}</b><span>Bedrooms</span><b>{row.beds}</b><span>Bathrooms</span><b>{row.baths}</b><span>Floor area</span><b>{Number(row.sizeSqft || 0).toLocaleString()} sq ft</b><span>Land area</span><b>{row.landAreaSqFt ? `${Number(row.landAreaSqFt).toLocaleString()} sq ft` : "—"}</b><span>Furnishing</span><b>{row.furnishing || "—"}</b><span>Availability</span><b>{row.availability || "—"}</b><span>Photos</span><b>{gallery.length}</b><span>Videos</span><b>{(row.videoUrls || []).length}</b><span>Layout plan</span><b>{row.layoutPlanUrl ? "Uploaded" : "—"}</b><span>Agency</span><b>{row.agency?.name}</b><span>Agent</span><b>{row.agent?.name || "Unassigned"}</b><span>Project</span><b>{row.project?.name || "—"}</b><span>Private address</span><b>{row.addressPrivate || "—"}</b></div></section>
    </div>
    <Metrics cols={4}><Stat icon="Eye" title="Property views" value={row.views} note="Recorded views" /><Stat icon="Users" title="Unique viewers" value={row.uniqueViewers} note="Deduplicated" tone="purple" /><Stat icon="Bookmark" title="Saves" value={row.saves} note="On this listing" tone="pink" /><Stat icon="MessageSquareText" title="Enquiries" value={row.enquiries?.length || 0} note={`${row.offers?.length || 0} offers`} tone="green" /></Metrics>
    <div className="grid three"><section className="card panel stack"><h2>Photos</h2>{gallery.map((photo: any, index: number) => <div key={photo.id} className="list-row"><button type="button" onClick={() => setActive(index)}><Thumb url={photo.url} /></button><span className="stack-name"><b>{photo.width && photo.height ? `${photo.width}×${photo.height}` : "Size not measured"}</b><small>{index === 0 ? "Cover" : `Photo ${index + 1}`}</small></span><Badge status={photo.quality === "PASS" || photo.quality === "READY" ? "PASS" : photo.quality === "FAILED" ? "FAILED" : "PENDING"}>{pretty(photo.quality || "PENDING")}</Badge></div>)}{!gallery.length && <div className="empty">No photos yet.</div>}<div className="inline-actions">{gallery[active] && active !== 0 && <button className="btn outline sm" onClick={() => { const next = [...gallery]; const [chosen] = next.splice(active, 1); savePhotos([chosen, ...next]).catch((error) => notify(error.message)); }}>Make cover</button>}{gallery[active] && <button className="btn outline sm" onClick={() => savePhotos(gallery.filter((_: any, index: number) => index !== active)).catch((error) => notify(error.message))}>Remove</button>}<label className="btn outline sm">Add photo<input type="file" accept="image/*" hidden onChange={async (event) => { const file = event.target.files?.[0]; event.target.value = ""; if (!file) return; try { const uploaded = await uploadFile(file); const size = await new Promise<{ width: number; height: number }>((resolve) => { const image = new Image(); image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight }); image.onerror = () => resolve({ width: 0, height: 0 }); image.src = uploaded.url; }); await api(`/api/properties/${row.id}/photos`, { method: "POST", body: { photos: [{ url: uploaded.url, ...size }] } }); notify("Photo added."); state.reload(); } catch (error) { notify(error instanceof Error ? error.message : "Could not add the photo"); } }} /></label></div>{(row.videoUrls || []).map((url: string) => <video key={url} src={url} controls playsInline style={{ width: "100%", borderRadius: 12 }} />)}<p className="muted">{row.note}</p></section>
      <section className="card panel"><h2>Recent enquiries and offers</h2>{(row.enquiries || []).slice(0, 4).map((item: any) => <div key={item.id} className="list-row"><Who name={item.freeUser?.name} sub={item.summary} /><Badge status={item.status}>{pretty(item.status)}</Badge></div>)}{(row.offers || []).slice(0, 3).map((item: any) => <div key={item.id} className="list-row"><Who name={item.freeUser?.name || "Offer"} sub={money(item.amount, item.currency)} /><Badge status={item.status}>{pretty(item.status)}</Badge></div>)}</section>
      <section className="card panel"><h2>Report an outcome</h2><p className="muted">Sold, let and withdrawn are agency reports. An accepted offer does not sell the property.</p><div className="stack"><Select value={status} set={setStatus} options={["AVAILABLE", "UNDER_OFFER", "SOLD", "LET", "WITHDRAWN", "EXPIRED"]} /><select value={lead} onChange={(event) => setLead(event.target.value)}><option value="unknown">Lead source unknown</option><option value="yes">Lead came through PlaceIn</option><option value="no">Lead did not come through PlaceIn</option></select><textarea value={reason} onChange={(event) => setReason(event.target.value)} /><button className="btn gold" onClick={() => act(`/api/properties/${row.id}/status`, { status, reason, leadAttributedToPlaceIn: lead === "unknown" ? undefined : lead === "yes" })}>Save outcome</button></div></section></div>
    <Table columns={["When", "Actor", "Change", "Reason"]} rows={(row.events || []).map((event: any) => [when(event.createdAt), event.actorName, pretty(event.change || event.fromStatus), event.reason || "—"])} />
  </>;
  }}</Gate>;
}
