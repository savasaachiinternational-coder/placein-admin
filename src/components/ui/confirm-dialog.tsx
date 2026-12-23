"use client";

import { useEffect } from "react";

export function ConfirmDialog({ title, body, reason, onReason, confirmLabel, danger, busy, onCancel, onConfirm }: { title: string; body: string; reason?: string; onReason?: (value: string) => void; confirmLabel: string; danger?: boolean; busy?: boolean; onCancel: () => void; onConfirm: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onCancel(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);
  return <div className="modal-scrim" onMouseDown={onCancel}><form className="modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title" onMouseDown={(event) => event.stopPropagation()} onSubmit={(event) => { event.preventDefault(); if (!busy) onConfirm(); }}>
    <h2 id="confirm-title">{title}</h2><p>{body}</p>
    {onReason && <label>Reason <abbr className="req" title="Required">*</abbr><textarea value={reason || ""} onChange={(event) => onReason(event.target.value)} placeholder="Why is this change being made?" required minLength={3} /></label>}
    <div className="inline-actions"><button type="button" className="btn outline" onClick={onCancel}>Cancel</button><button type="submit" className={danger ? "btn danger" : "btn gold"} disabled={busy}>{busy ? "Working…" : confirmLabel}</button></div>
  </form></div>;
}
