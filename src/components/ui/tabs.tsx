"use client";

export function Tabs({ items, value, onChange }: { items: string[]; value: string; onChange: (value: string) => void }) {
  return <div className="tabs">{items.map((item) => <button key={item} className={value === item ? "selected" : ""} onClick={() => onChange(item)}>{item}</button>)}</div>;
}

export function Seg({ items, value, onChange }: { items: { id: string; label: string }[]; value: string; onChange: (id: string) => void }) {
  return <div className="seg">{items.map((item) => <button key={item.id} className={value === item.id ? "on" : ""} onClick={() => onChange(item.id)}>{item.label}</button>)}</div>;
}
