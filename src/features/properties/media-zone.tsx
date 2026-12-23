"use client";

import { useRef, useState } from "react";
import { Icons } from "@/components/ui";

export type MediaKind = "photo" | "video" | "plan";

export type PendingUpload = { id: string; kind: MediaKind; file: File; name: string; size: number; preview: string; progress: number; failed?: boolean };

export function MediaZone({ icon, title, hint, count, accept, multiple, label, small, compact, full, onFiles, children }: { icon: "Image" | "Video" | "FileText"; title: string; hint: string; count: string; accept: string; multiple?: boolean; label: string; small: string; compact: boolean; full: boolean; onFiles: (files: FileList | null) => void; children: React.ReactNode }) {
  const [over, setOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const Icon = Icons[icon];
  return <section className="media-zone">
    <header><span className="media-zone-icon"><Icon size={18} /></span><div><h3>{title}</h3><small>{hint}</small></div><em className={full ? "full" : ""}>{count}</em></header>
    {!full && <div role="button" tabIndex={0} className={`media-drop${compact ? " compact" : ""}${over ? " over" : ""}`} onClick={() => inputRef.current?.click()} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); inputRef.current?.click(); } }} onDragOver={(event) => { if (!event.dataTransfer.types.includes("Files")) return; event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(event) => { event.preventDefault(); setOver(false); onFiles(event.dataTransfer.files); }}>
      <span className="media-drop-icon"><Icons.CloudUpload size={compact ? 20 : 26} /></span>
      <div><b>{over ? "Drop to upload" : <>{label} <span>browse</span></>}</b><small>{small}</small></div>
      {compact && <span className="btn outline sm"><Icons.Plus size={14} /> Add</span>}
      <input ref={inputRef} hidden type="file" accept={accept} multiple={multiple} onChange={(event) => { onFiles(event.target.files); event.target.value = ""; }} />
    </div>}
    {compact && <div className={icon === "FileText" ? "media-list" : "media-grid"}>{children}</div>}
  </section>;
}

export function PendingTile({ item, wide, onRetry, onRemove }: { item: PendingUpload; wide?: boolean; onRetry: () => void; onRemove: () => void }) {
  const percent = Math.round(item.progress * 100);
  const thumb = item.kind === "video" ? <video src={item.preview} muted playsInline preload="metadata" /> : item.preview ? <img alt="" src={item.preview} /> : <span className="media-file-icon"><Icons.FileText size={22} /></span>;
  const status = item.failed
    ? <div className="media-status"><Icons.TriangleAlert size={18} /><b>Upload failed</b><div><button type="button" onClick={onRetry}><Icons.RotateCw size={13} /> Retry</button><button type="button" onClick={onRemove}>Remove</button></div></div>
    : <div className="media-status"><Icons.LoaderCircle size={18} className="spin" /><b>{percent}%</b><span className="progress"><i style={{ width: `${Math.max(4, percent)}%` }} /></span></div>;
  if (wide) return <div className={`media-file pending${item.failed ? " failed" : ""}`}>{thumb}<div><b>{item.name}</b><small>{item.failed ? "Upload failed" : `Uploading · ${percent}%`}</small>{!item.failed && <span className="progress"><i style={{ width: `${Math.max(4, percent)}%` }} /></span>}</div>{item.failed && <button type="button" className="btn outline sm" onClick={onRetry}><Icons.RotateCw size={14} /> Retry</button>}<button type="button" className="btn ghost sm" onClick={onRemove}>Remove</button></div>;
  return <div className={`media-tile pending${item.failed ? " failed" : ""}`} title={item.name}>{thumb}{status}</div>;
}
