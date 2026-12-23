"use client";

import { useEffect, useRef, useState } from "react";
import { uploadFile } from "@/lib/api";

export function PhotoCropper({ photo, onCancel, onSave }: { photo: { url: string }; onCancel: () => void; onSave: (url: string, size?: { width: number; height: number }) => Promise<void> | void }) {
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ edge: string; x: number; y: number; box: { x: number; y: number; w: number; h: number } } | null>(null);
  const [box, setBox] = useState({ x: 8, y: 8, w: 84, h: 84 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    function move(event: PointerEvent) {
      if (!drag.current || !frame.current) return;
      const bounds = frame.current.getBoundingClientRect();
      const dx = ((event.clientX - drag.current.x) / bounds.width) * 100;
      const dy = ((event.clientY - drag.current.y) / bounds.height) * 100;
      const start = drag.current.box;
      const edge = drag.current.edge;
      let x = start.x;
      let y = start.y;
      let w = start.w;
      let h = start.h;
      if (edge === "move") {
        x = Math.max(0, Math.min(100 - w, start.x + dx));
        y = Math.max(0, Math.min(100 - h, start.y + dy));
      } else {
        if (edge.includes("w")) { x = start.x + dx; w = start.w - dx; }
        if (edge.includes("e")) w = start.w + dx;
        if (edge.includes("n")) { y = start.y + dy; h = start.h - dy; }
        if (edge.includes("s")) h = start.h + dy;
        if (w < 12) { if (edge.includes("w")) x = start.x + start.w - 12; w = 12; }
        if (h < 12) { if (edge.includes("n")) y = start.y + start.h - 12; h = 12; }
        x = Math.max(0, x);
        y = Math.max(0, y);
        if (x + w > 100) w = 100 - x;
        if (y + h > 100) h = 100 - y;
      }
      setBox({ x, y, w, h });
    }
    function end() { drag.current = null; }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
    };
  }, []);
  function begin(event: React.PointerEvent, edge: string) {
    event.preventDefault();
    event.stopPropagation();
    drag.current = { edge, x: event.clientX, y: event.clientY, box: { ...box } };
  }
  async function save() {
    setBusy(true);
    setError("");
    try {
      const image = new Image();
      image.crossOrigin = "anonymous";
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("This photo could not be opened for cropping."));
        image.src = photo.url;
      });
      const canvas = document.createElement("canvas");
      const sx = (box.x / 100) * image.naturalWidth;
      const sy = (box.y / 100) * image.naturalHeight;
      canvas.width = Math.max(1, Math.round((box.w / 100) * image.naturalWidth));
      canvas.height = Math.max(1, Math.round((box.h / 100) * image.naturalHeight));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("This photo could not be cropped.");
      context.drawImage(image, sx, sy, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
      if (!blob) throw new Error("This photo could not be cropped. Upload it again, then crop the new copy.");
      const uploaded = await uploadFile(new File([blob], "cropped.jpg", { type: "image/jpeg" }));
      await onSave(uploaded.url, { width: canvas.width, height: canvas.height });
    } catch (err) {
      setError(err instanceof Error ? err.message : "This photo could not be cropped.");
      setBusy(false);
    }
  }
  const handles = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
  return <div className="cropper">
    <p className="muted">Drag inside the frame to move it. Drag a corner or an edge to change its size.</p>
    <div className="crop-frame" ref={frame}>
      <img src={photo.url} alt="" draggable={false} />
      <div className="crop-box" style={{ left: `${box.x}%`, top: `${box.y}%`, width: `${box.w}%`, height: `${box.h}%` }} onPointerDown={(event) => begin(event, "move")}>
        <span className="crop-grid" />
        {handles.map((edge) => <i key={edge} className={`crop-handle ${edge}`} onPointerDown={(event) => begin(event, edge)} />)}
      </div>
    </div>
    {error && <div className="error-box">{error}</div>}
    <div className="inline-actions"><button type="button" className="btn outline" onClick={onCancel} disabled={busy}>Cancel</button><button type="button" className="btn gold" onClick={save} disabled={busy}>{busy ? "Saving…" : "Use cropped photo"}</button></div>
  </div>;
}
