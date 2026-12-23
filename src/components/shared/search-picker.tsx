"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useQuery } from "@/hooks/use-query";
import { useSettled } from "@/hooks/use-settled";

export type PickerOption = { id: string; label: string; detail?: string };

/** A search box that fetches a few matches as you type, for lists too long to load in full. */
export function SearchPicker({ label, placeholder, path, option, value, onPick }: { label: string; placeholder: string; path: (search: string) => string; option: (row: any) => PickerOption; value: PickerOption | null; onPick: (next: PickerOption | null) => void }) {
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [cursor, setCursor] = useState(0);
  const search = useSettled(text.trim());
  const state = useQuery(open ? path(search) : null);
  const options: PickerOption[] = (state.data?.data || []).map(option);
  useEffect(() => { setCursor(0); }, [search]);
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => { if (!boxRef.current?.contains(event.target as Node)) setOpen(false); };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [open]);
  function pick(next: PickerOption) { onPick(next); setText(""); setOpen(false); }
  function onKey(event: React.KeyboardEvent) {
    if (event.key === "Escape" || event.key === "Tab") { setOpen(false); return; }
    if (event.key === "Enter") { event.preventDefault(); if (open && options[cursor]) pick(options[cursor]); return; }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    if (!open) { setOpen(true); return; }
    if (options.length) setCursor((cursor + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
  }
  return <div className="search-picker" ref={boxRef}>
    <input role="combobox" aria-label={label} aria-expanded={open} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={open && options[cursor] ? `${listId}-${cursor}` : undefined} autoComplete="off" placeholder={placeholder} value={open ? text : value?.label || ""} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onChange={(event) => { setText(event.target.value); setOpen(true); if (value) onPick(null); }} onKeyDown={onKey} />
    {open && <div className="search-picker-list" role="listbox" id={listId} aria-label={label}>
      {options.map((item, index) => <button type="button" role="option" tabIndex={-1} id={`${listId}-${index}`} aria-selected={index === cursor} key={item.id} onMouseDown={(event) => event.preventDefault()} onClick={() => pick(item)}><b>{item.label}</b>{item.detail && <small>{item.detail}</small>}</button>)}
      {!options.length && <p role="status">{state.loading ? "Searching…" : state.error || "No matches."}</p>}
    </div>}
  </div>;
}
