"use client";

import { useEffect, useRef, useState } from "react";
import { Icons, Thumb } from "@/components/ui";
import { SearchPicker, type PickerOption } from "@/components/shared/search-picker";
import { useQuery } from "@/hooks/use-query";
import { api, uploadFile } from "@/lib/api";
import { money, pretty } from "@/lib/format";
import { MAX_UPLOAD_MB } from "@/lib/validation";
import type { Go } from "@/types/console";
import { bytesLabel, readVideoFile, reelClock } from "./video-file";

export function UploadReel({ notify, go }: { notify: (s: string) => void; go: Go }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewRef = useRef("");
  const [caption, setCaption] = useState("");
  const [propertyId, setPropertyId] = useState("");
  const [agent, setAgent] = useState<PickerOption | null>(null);
  const agentId = agent?.id || "";
  const [videoUrl, setVideoUrl] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [frames, setFrames] = useState<string[]>([]);
  const [previewUrl, setPreviewUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileSize, setFileSize] = useState(0);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [checks, setChecks] = useState({ formatOk: false, sizeOk: false, width: 0, height: 0, duration: Number.NaN, read: false });
  const [saved, setSaved] = useState<{ id: string; signature: string } | null>(null);
  const [editingId, setEditingId] = useState("");
  const detail = useQuery(propertyId ? `/api/properties/${propertyId}` : null);
  const property = propertyId && detail.data?.id === propertyId ? detail.data : null;
  const photos = detail.data?.id === propertyId ? [...(detail.data.photos || [])].sort((a: any, b: any) => Number(b.isCover) - Number(a.isCover)) : [];
  const covers = [...frames.map((url) => ({ url, key: url })), ...photos.map((photo: any) => ({ url: photo.url, key: photo.id }))];
  const resolutionOk = checks.read && checks.width > 0 && checks.height > 0;
  const durationOk = checks.read && Number.isFinite(checks.duration) && checks.duration >= 3 && checks.duration <= 90;
  const chosen = Boolean(fileName || videoUrl);
  const passes = chosen && checks.formatOk && checks.sizeOk && checks.read && resolutionOk && durationOk;
  const signature = JSON.stringify({ caption: caption.trim(), propertyId, agentId, videoUrl, coverUrl });

  useEffect(() => { previewRef.current = previewUrl; }, [previewUrl]);
  useEffect(() => () => { if (previewRef.current) URL.revokeObjectURL(previewRef.current); }, []);
  useEffect(() => { if (property?.agent?.id) setAgent({ id: property.agent.id, label: property.agent.name }); }, [property?.agent?.id]);
  useEffect(() => {
    const edit = new URLSearchParams(window.location.search).get("edit");
    if (!edit) return;
    setEditingId(edit);
    api(`/api/reels/${edit}`).then((row) => {
      setCaption(row.caption || "");
      setPropertyId(row.property?.id || "");
      setAgent(row.agent ? { id: row.agent.id, label: row.agent.name } : null);
      setVideoUrl(row.videoUrl || "");
      setCoverUrl(row.coverUrl || "");
      setPreviewUrl(row.videoUrl || "");
      setFileName(row.videoUrl ? "Current video" : "");
      setChecks({ formatOk: true, sizeOk: true, width: row.width || 0, height: row.height || 0, duration: row.durationSec || 0, read: Boolean(row.videoUrl) });
    }).catch((error) => notify(error instanceof Error ? error.message : "Could not open this reel"));
  }, []);

  async function onFile(file?: File) {
    if (!file) return;
    setVideoUrl("");
    setProgress(0);
    setPlaying(false);
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    const formatOk = /^(video\/mp4|video\/quicktime|video\/webm)$/.test(file.type) || /\.(mp4|mov|webm)$/i.test(file.name);
    const sizeOk = file.size <= MAX_UPLOAD_MB * 1024 * 1024;
    setFileName(file.name);
    setFileSize(file.size);
    let meta: { width: number; height: number; duration: number; url: string };
    try {
      meta = await readVideoFile(file);
    } catch (error) {
      setPreviewUrl("");
      setChecks({ formatOk, sizeOk, width: 0, height: 0, duration: Number.NaN, read: false });
      notify(error instanceof Error ? error.message : "This video could not be read.");
      return;
    }
    setPreviewUrl(meta.url);
    setChecks({ formatOk, sizeOk, width: meta.width, height: meta.height, duration: meta.duration, read: true });
    const meetsRules = formatOk && sizeOk && meta.width > 0 && meta.height > 0 && meta.duration >= 3 && meta.duration <= 90;
    if (!meetsRules) {
      notify("This video does not meet the reel rules, so it was not stored.");
      return;
    }
    setUploading(true);
    try {
      const stored = await uploadFile(file, setProgress);
      setVideoUrl(stored.url);
      setFileName(stored.originalName || file.name);
      setFileSize(stored.size || file.size);
      setProgress(1);
      notify("");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function useFrame() {
    const node = videoRef.current;
    if (!node || !node.videoWidth) {
      notify("Wait until the preview is ready, then use the current frame.");
      return;
    }
    setCapturing(true);
    try {
      if (node.readyState < 2 || node.currentTime === 0) {
        await new Promise<void>((resolve, reject) => {
          const timer = window.setTimeout(() => reject(new Error("Could not read this frame.")), 2500);
          node.addEventListener("seeked", () => { window.clearTimeout(timer); resolve(); }, { once: true });
          node.currentTime = Math.min(0.12, Math.max((node.duration || 1) / 2, 0));
        });
      }
      const blob = await new Promise<Blob>((resolve, reject) => {
        const canvas = document.createElement("canvas");
        canvas.width = node.videoWidth;
        canvas.height = node.videoHeight;
        const context = canvas.getContext("2d");
        if (!context) { reject(new Error("Could not read this frame.")); return; }
        context.drawImage(node, 0, 0);
        canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Could not read this frame.")), "image/jpeg", 0.92);
      });
      const stored = await uploadFile(new File([blob], "reel-cover.jpg", { type: "image/jpeg" }));
      setFrames((current) => [stored.url, ...current.filter((url) => url !== stored.url)]);
      setCoverUrl(stored.url);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not use this frame");
    } finally {
      setCapturing(false);
    }
  }

  function togglePlay() {
    const node = videoRef.current;
    if (!node) return;
    if (node.paused) node.play().then(() => setPlaying(true)).catch(() => notify("This preview could not play in the browser."));
    else { node.pause(); setPlaying(false); }
  }

  async function save(submit: boolean) {
    if (caption.length > 300) return notify("Caption must be 300 characters or fewer.");
    if (!propertyId) return notify("Link this reel to a property.");
    if (uploading) return notify("Wait for the video upload to finish.");
    if (submit && !videoUrl) return notify("Upload a video before submitting.");
    if (submit && !passes && !editingId) return notify("Use an MP4, MOV or WebM between 3 and 90 seconds and under 100 MB.");
    setBusy(true);
    try {
      const body = {
        caption: caption.trim(), propertyId, agencyId: property?.agency?.id, agentId: agentId || undefined,
        videoUrl: videoUrl || undefined, coverUrl: coverUrl || undefined,
        durationSec: Number.isFinite(checks.duration) ? Math.round(checks.duration) : undefined,
        width: checks.width || undefined, height: checks.height || undefined,
      };
      let id = editingId || (saved && saved.signature === signature ? saved.id : "");
      if (editingId) await api(`/api/reels/${editingId}`, { method: "PATCH", body });
      else if (!id) {
        const created = await api("/api/reels", { method: "POST", body });
        id = created.id;
        setSaved({ id, signature });
      }
      if (!submit) {
        notify(editingId ? "Reel updated." : "Draft saved.");
        return;
      }
      const submitted = await api(`/api/reels/${id}/submit`, { method: "POST", body: {} });
      go("reels");
      notify(`Reel is ${pretty(submitted.publication)}.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  function mark(ok: boolean, known = true) {
    if (!chosen) return "wait";
    if (!known) return "fail";
    return ok ? "pass" : "fail";
  }
  const rules = [
    { title: "Format", standard: "MP4, MOV or WebM", detail: "Use MP4, MOV or WebM", state: mark(checks.formatOk) },
    { title: "Resolution", standard: "Saved with the video", detail: chosen && checks.read ? `${checks.width || "—"} × ${checks.height || "—"}` : "Size could not be read", state: mark(resolutionOk, checks.read) },
    { title: "Duration", standard: "3 to 90 seconds", detail: chosen && checks.read && Number.isFinite(checks.duration) ? reelClock(checks.duration) : "Length could not be read", state: mark(durationOk, checks.read && Number.isFinite(checks.duration)) },
    { title: "File size", standard: "Up to 100 MB", detail: chosen ? bytesLabel(fileSize) : "Size could not be read", state: mark(checks.sizeOk) },
  ];

  return <>
    <div className="page-head"><div>
      <h1 className="with-back"><button type="button" onClick={() => go("reels")} aria-label="Back to reels"><Icons.ArrowLeft size={22} /></button>{editingId ? "Edit reel" : "Upload reel"}</h1>
      <p>Same fields as the app: a video, one listing, and an optional caption. Saving here updates the reel the app shows.</p>
    </div></div>
    <input ref={fileRef} hidden type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; onFile(file); }} />
    <div className="upload-layout">
      <section className="card panel">
        <h2>Video upload</h2>
        <p className="lead">Upload the property video. MP4, MOV or WebM, 3 to 90 seconds, up to 100 MB.</p>
        {previewUrl ? <div className={`reel-stage${over ? " over" : ""}`} onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(event) => { event.preventDefault(); setOver(false); onFile(event.dataTransfer.files?.[0]); }}><div className="reel-preview">
          <video ref={videoRef} src={previewUrl} playsInline onEnded={() => setPlaying(false)} onClick={togglePlay} />
          <button type="button" className="play" onClick={togglePlay} aria-label={playing ? "Pause preview" : "Play preview"}>{playing ? <Icons.Pause size={20} fill="currentColor" /> : <Icons.Play size={20} fill="currentColor" />}</button>
          {Number.isFinite(checks.duration) && <span className="time">{reelClock(checks.duration)}</span>}
        </div></div> : <label className={`drop reel-drop${over ? " over" : ""}`} onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(event) => { event.preventDefault(); setOver(false); onFile(event.dataTransfer.files?.[0]); }}>
          <Icons.Clapperboard size={28} />
          <b>Drag and drop a video here or <span>choose file</span></b>
          <small>MP4, MOV or WebM · 3 to 90 seconds · Up to 100 MB</small>
          <input hidden type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; onFile(file); }} />
        </label>}
        {(uploading || videoUrl) && <div className="upload-ok"><div className="ok-top"><Icons.CircleCheck size={18} /><div><b>{uploading ? "Uploading video" : "Video uploaded successfully"}</b><small>{fileName}{!uploading && <button type="button" className="text-replace" onClick={() => fileRef.current?.click()}>Replace</button>}</small></div><em>{bytesLabel(fileSize)}</em></div><div className="bar-line"><span className="progress"><i style={{ width: `${Math.round((uploading ? progress : 1) * 100)}%` }} /></span><em>{Math.round((uploading ? progress : 1) * 100)}%</em></div></div>}
        {chosen && !videoUrl && !uploading && <div className="inline-actions"><button type="button" className="btn outline sm" onClick={() => fileRef.current?.click()}>Replace video</button></div>}
        <div className="req-row">{rules.map((rule) => <article key={rule.title}>{rule.state === "fail" ? <Icons.CircleX className="fail" size={16} /> : rule.title === "Format" ? <Icons.FileText className={rule.state} size={16} /> : <Icons.CircleCheck className={rule.state} size={16} />}<span><b>{rule.title}</b><small>{rule.state === "fail" ? rule.detail : rule.standard}</small></span></article>)}</div>
        <div className="note edit-note"><Icons.Video size={16} /><span><b>{editingId ? "Editing this reel" : "New reel"}</b>Changes to the video, listing and caption are saved on the same record the app uses.</span>{editingId && <button type="button" className="btn outline sm" onClick={() => api(`/api/reels/${editingId}`, { method: "DELETE" }).then(() => go("reels")).catch((error) => notify(error instanceof Error ? error.message : "Could not delete"))}>Delete reel</button>}</div>
      </section>
      <section className="card panel">
        <h2>Reel details</h2>
        <label><span>Caption</span><div className="caption-box"><textarea maxLength={300} value={caption} placeholder="Optional caption buyers will see. Up to 300 characters." onChange={(event) => setCaption(event.target.value)} /><span>{caption.length} / 300</span></div></label>
        <div className="field"><span className="field-label">Link to property <abbr className="req" title="Required">*</abbr></span>
          <SearchPicker label="Link to property" placeholder="Search by title, reference or location" path={(search) => `/api/properties?page=1&pageSize=10&q=${encodeURIComponent(search)}`} option={(row) => ({ id: row.id, label: row.title, detail: `${row.reference ? `${row.reference} · ` : ""}${row.area}, ${row.city} · ${money(row.price, row.currency)}` })} value={propertyId ? { id: propertyId, label: property?.title || "Loading…" } : null} onPick={(next) => { setPropertyId(next?.id || ""); setCoverUrl(""); }} />
          {property && <div className="choice plain"><Thumb url={property.coverUrl} /><span><b>{property.title}</b><small>{property.area}, {property.city}</small><small>{property.beds} beds · {property.baths} baths · {Number(property.sizeSqft || 0).toLocaleString()} sq ft · {money(property.price, property.currency)}</small></span></div>}
        </div>
        <div className="pair-fields">
          <label>Project (inherited)<div className="choice plain inherited"><Icons.Folder size={16} /><b>{property?.project?.name || (property ? "No project on this listing" : "Choose a property first")}</b><Icons.ChevronDown size={16} /></div></label>
          <div className="field"><span className="field-label">Assigned agent</span><SearchPicker label="Assigned agent" placeholder="Uses your account if left empty" path={(search) => `/api/agents?page=1&pageSize=10&q=${encodeURIComponent(search)}`} option={(row) => ({ id: row.id, label: row.name, detail: pretty(row.role) })} value={agent} onPick={setAgent} /></div>
        </div>
        <div className="panel-head"><h3>Cover image</h3><button type="button" className="linkish" disabled={!previewUrl || capturing || uploading} onClick={useFrame}><Icons.Crop size={15} />{capturing ? "Reading frame…" : "Use current frame"}</button></div>
        <p className="lead">Optional. The app uses the video itself; a cover is shown in this library.</p>
        {covers.length > 0 ? <div className="cover-row">{covers.map((cover) => <button type="button" key={cover.key} className={coverUrl === cover.url ? "on" : ""} style={{ backgroundImage: `url(${cover.url})` }} onClick={() => setCoverUrl(cover.url)} aria-label="Use this cover"><i><Icons.Check size={12} /></i></button>)}</div> : <p className="muted">{propertyId ? "This property has no photos yet. Use the current frame once the video preview is ready." : "Link a property to use its photos, or capture the current video frame."}</p>}
        <div className="upload-actions"><button type="button" className="btn outline" disabled={busy || uploading} onClick={() => save(false)}>{editingId ? "Save changes" : "Save draft"}</button><button type="button" className="btn gold" disabled={busy || uploading} onClick={() => save(true)}>{editingId ? "Save and publish" : "Submit for approval"} <Icons.ArrowRight size={16} /></button></div>
      </section>
    </div>
  </>;
}
