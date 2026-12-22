"use client";

import { useEffect, useState } from "react";
import { Icons } from "./icons";

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const Comp = (Icons as Record<string, React.ElementType>)[name] || Icons.Circle;
  return <Comp size={size} />;
}

export function money(value?: number | null, currency?: string) {
  if (value === undefined || value === null) return "Hidden";
  const code = currency === "MYR" ? "RM" : currency || "";
  return `${code} ${Number(value).toLocaleString()}`.trim();
}

export function when(value?: string | null) {
  return value ? new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
}

export function day(value?: string | null) {
  return value ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
}

export function pretty(status?: string | null) {
  if (!status) return "—";
  return status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function tone(status?: string) {
  const value = (status || "").toUpperCase();
  if (["LIVE", "ACTIVE", "PAID", "VERIFIED", "CONFIRMED", "ANSWERED", "OPERATIONAL", "APPROVED", "PASS", "READY", "PUBLISHED", "AVAILABLE", "RESPONDED", "MATCHED"].includes(value)) return "green";
  if (["SOLD", "ACKNOWLEDGED"].includes(value)) return "blue";
  if (["LET", "TRIAL", "PROCESSING"].includes(value)) return "purple";
  if (["OVERDUE", "FAILED", "REJECTED", "TAKEN_DOWN", "HIGH", "URGENT", "NO_SHOW", "DEACTIVATED", "CANCELLED", "PAST_DUE"].includes(value)) return "red";
  if (["UNDER_OFFER", "PENDING", "PENDING_REVIEW", "AWAITING", "AWAITING_CUSTOMER", "CHANGES_REQUESTED", "RESCHEDULE_PROPOSED", "DRAFT", "PARTIALLY_PAID", "INVESTIGATING", "DEGRADED", "SUBMITTED", "UNANSWERED"].includes(value)) return "amber";
  return "slate";
}

export function initials(name?: string) {
  const parts = (name || "?").trim().split(/\s+/);
  return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase() || "?";
}

export function hue(name?: string) {
  const text = name || "";
  return `c${text.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0) % 6}`;
}

export function Avatar({ name, className = "" }: { name?: string; className?: string }) {
  return <span className={`ava sm ${hue(name)} ${className}`}>{initials(name)}</span>;
}

export function Who({ name, sub }: { name?: string; sub?: string }) {
  return <div className="who"><Avatar name={name} /><p><b>{name || "—"}</b>{sub && <small>{sub}</small>}</p></div>;
}

export function Thumb({ url }: { url?: string | null }) {
  return <div className="thumb" style={{ backgroundImage: url ? `url(${url})` : undefined }} />;
}

export function Badge({ children, status }: { children: React.ReactNode; status?: string }) {
  return <span className={`badge ${tone(status)}`}>{children}</span>;
}

export function Page({ title, sub, actions, crumb }: { code?: string; title: string; sub?: string; actions?: React.ReactNode; crumb?: React.ReactNode }) {
  return <div className="page-head"><div>{crumb}<h1>{title}</h1>{sub && <p>{sub}</p>}</div><div className="page-actions">{actions}</div></div>;
}

export function Metric({ icon, title, value, note, tone = "blue", onClick }: { icon: string; title: string; value: React.ReactNode; note?: string; tone?: string; onClick?: () => void }) {
  const body = <><div className={`stat-icon ${tone}`}><Icon name={icon} size={22} /></div><div><span>{title}</span><strong className={typeof value === "string" && value.length > 9 && /[a-z]/i.test(value) ? "long" : undefined}>{value}</strong>{note && <small>{note}</small>}</div></>;
  if (onClick) return <button type="button" className="stat card stat-link" onClick={onClick}>{body}</button>;
  return <div className="stat card">{body}</div>;
}

export function Metrics({ children, cols = 4 }: { children: React.ReactNode; cols?: 3 | 4 | 5 | 6 }) {
  return <div className={`stats ${cols === 5 ? "five" : cols === 6 ? "six" : cols === 3 ? "three" : ""}`}>{children}</div>;
}

export function Note({ children }: { children: React.ReactNode }) {
  return <div className="note"><Icons.Info size={16} /><span>{children}</span></div>;
}

export function Tabs({ items, value, onChange }: { items: string[]; value: string; onChange: (value: string) => void }) {
  return <div className="tabs">{items.map((item) => <button key={item} className={value === item ? "selected" : ""} onClick={() => onChange(item)}>{item}</button>)}</div>;
}

export function Seg({ items, value, onChange }: { items: { id: string; label: string }[]; value: string; onChange: (id: string) => void }) {
  return <div className="seg">{items.map((item) => <button key={item.id} className={value === item.id ? "on" : ""} onClick={() => onChange(item.id)}>{item.label}</button>)}</div>;
}

export function Pager({ data, page, setPage, pageSize, setPageSize }: { data: any; page: number; setPage: (n: number) => void; pageSize?: number; setPageSize?: (n: number) => void }) {
  const sizer = setPageSize && <label className="page-size">Rows<select aria-label="Rows per page" value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}>{[10, 20, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}</select></label>;
  const total = Number(data?.total || 0);
  const from = total ? (Number(data.page || page) - 1) * Number(data.pageSize || pageSize || total) + 1 : 0;
  const to = total ? Math.min(total, Number(data.page || page) * Number(data.pageSize || pageSize || total)) : 0;
  const pages = Number(data?.pageCount || 1);
  return <div className="pager"><span>{total ? `Showing ${from}–${to} of ${total.toLocaleString()}` : "Showing 0 of 0"}</span>{sizer}{pages > 1 && <><button type="button" className="btn outline sm" disabled={page <= 1} onClick={() => setPage(page - 1)}><Icons.ChevronLeft size={14} /> Previous</button><span className="page-num">{data.page}</span><button type="button" className="btn outline sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next <Icons.ChevronRight size={14} /></button></>}</div>;
}

function cellText(node: React.ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(cellText).join(" ");
  if (typeof node === "object" && "props" in node) return cellText((node as { props?: { children?: React.ReactNode } }).props?.children);
  return "";
}

function compareCells(a: React.ReactNode, b: React.ReactNode) {
  const left = cellText(a).trim();
  const right = cellText(b).trim();
  const leftNumber = left.replace(/[^0-9.-]/g, "");
  const rightNumber = right.replace(/[^0-9.-]/g, "");
  const numeric = leftNumber && rightNumber && !/[a-z]/i.test(left) && !/[a-z]/i.test(right);
  if (numeric) return Number(leftNumber) - Number(rightNumber);
  // Amounts such as "RM 540,000": group by the currency code, then compare the number.
  const amount = /^([A-Za-z£$€]{1,4})\s?(-?[\d,]+(?:\.\d+)?)$/;
  const leftAmount = left.match(amount);
  const rightAmount = right.match(amount);
  if (leftAmount && rightAmount) {
    if (leftAmount[1] !== rightAmount[1]) return leftAmount[1].localeCompare(rightAmount[1]);
    return Number(leftAmount[2].replace(/,/g, "")) - Number(rightAmount[2].replace(/,/g, ""));
  }
  const leftTime = Date.parse(left);
  const rightTime = Date.parse(right);
  if (!Number.isNaN(leftTime) && !Number.isNaN(rightTime) && left.length > 5 && right.length > 5) return leftTime - rightTime;
  return left.localeCompare(right, undefined, { numeric: true, sensitivity: "base" });
}

export function Table({ columns, rows, onRow, active, selected, onSelect, empty, sort, onSort }: { columns: string[]; rows: React.ReactNode[][]; onRow?: (index: number) => void; active?: number; selected?: number[]; onSelect?: (next: number[]) => void; empty?: string; sort?: { index: number; dir: "asc" | "desc" } | null; onSort?: (index: number) => void }) {
  const [localSort, setLocalSort] = useState<{ index: number; dir: "asc" | "desc" } | null>(null);
  const picking = Boolean(onSelect);
  const chosen = selected || [];
  const ordering = onSort ? sort : localSort;
  const indexed = rows.map((row, index) => ({ row, index }));
  const view = [...indexed];
  if (ordering && !onSort) {
    view.sort((a, b) => {
      const result = compareCells(a.row[ordering.index], b.row[ordering.index]);
      return ordering.dir === "asc" ? result : -result;
    });
  }
  const all = view.length > 0 && chosen.length === rows.length;
  const toggle = (index: number) => onSelect?.(chosen.includes(index) ? chosen.filter((value) => value !== index) : [...chosen, index]);
  function header(column: string, index: number) {
    if (!column.trim()) return column;
    const dir = ordering?.index === index ? ordering.dir : undefined;
    return <button type="button" className={`sort-btn${dir ? " on" : ""}`} aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none"} onClick={() => onSort ? onSort(index) : setLocalSort((current) => current?.index === index && current.dir === "asc" ? { index, dir: "desc" } : { index, dir: "asc" })}>{column}{dir === "asc" ? " ↑" : dir === "desc" ? " ↓" : ""}</button>;
  }
  return <div className="card table-scroll"><table><thead><tr>{picking && <th className="pick"><input type="checkbox" aria-label="Select all rows" checked={all} ref={(node) => { if (node) node.indeterminate = chosen.length > 0 && !all; }} onChange={() => onSelect?.(all ? [] : rows.map((_, index) => index))} /></th>}{columns.map((column, index) => <th key={`${column}-${index}`}>{header(column, index)}</th>)}</tr></thead><tbody>
    {view.length === 0 && <tr><td colSpan={columns.length + (picking ? 1 : 0)}><div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><b>{empty || "No records found"}</b><small>{empty ? "Try another search, or clear the filters." : "Nothing matches these filters yet."}</small></div></td></tr>}
    {view.map((item) => <tr key={item.index} className={`${onRow ? "clickable" : ""} ${active === item.index ? "on" : ""} ${chosen.includes(item.index) ? "picked" : ""}`} onClick={() => onRow?.(item.index)}>{picking && <td className="pick" onClick={(event) => event.stopPropagation()}><input type="checkbox" aria-label="Select row" checked={chosen.includes(item.index)} onChange={() => toggle(item.index)} /></td>}{item.row.map((cell, cellIndex) => <td key={cellIndex} className={typeof cell === "string" && cell.length > 42 ? "wrap" : typeof cell === "number" ? "num" : undefined}>{typeof cell === "number" ? cell.toLocaleString() : cell}</td>)}</tr>)}
  </tbody></table></div>;
}

export function Field({ label, required, error, children, className = "" }: { label: string; required?: boolean; error?: string; children: React.ReactNode; className?: string }) {
  return <label className={`field ${className}${error ? " bad" : ""}`}><span className="field-label">{label}{required && <abbr className="req" title="Required">*</abbr>}</span>{children}{error && <small className="field-error">{error}</small>}</label>;
}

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

export function Select({ value, set, options, labels }: { value: string; set: (value: string) => void; options: string[]; labels?: string[] }) {
  return <select value={value} onChange={(event) => set(event.target.value)}>{options.map((option, index) => <option key={option || "any"} value={option}>{labels?.[index] || (option ? pretty(option) : "All")}</option>)}</select>;
}

export function Bars({ series, field = "views" }: { series: any[]; field?: string }) {
  const value = (point: any) => Number(point[field] || point.views || point.enquiries || 0);
  const max = Math.max(1, ...series.map(value));
  const total = series.reduce((sum, point) => sum + value(point), 0);
  const label = (date?: string) => date ? new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
  return <div className="chart"><div className="chart-summary"><strong>{total.toLocaleString()}</strong><span>total across {series.length} days · peak {max.toLocaleString()}</span></div><div className="bars">{series.map((point, index) => <i key={point.date} style={{ height: `${Math.max(4, (value(point) / max) * 100)}%`, animationDelay: `${index * 0.02}s` }}><em>{value(point).toLocaleString()}<small>{label(point.date)}</small></em></i>)}</div><div className="axis"><span>{label(series[0]?.date)}</span><span>{label(series[Math.floor(series.length / 2)]?.date)}</span><span>{label(series[series.length - 1]?.date)}</span></div></div>;
}

export function Gate({ state, children }: { state: { loading: boolean; error: string; data: any; reload?: () => void }; children: (data: any) => React.ReactNode }) {
  if (state.loading) return <div className="skeleton" aria-busy="true" aria-label="Loading records"><div className="sk title-sk" /><div className="sk-row"><div className="sk stat-sk" /><div className="sk stat-sk" /><div className="sk stat-sk" /><div className="sk stat-sk" /></div><div className="sk block-sk" /></div>;
  if (state.error) return <div className="error-box"><p>This page could not be loaded. {state.error}</p>{state.reload && <button type="button" className="btn outline sm" onClick={state.reload}>Retry</button>}</div>;
  if (!state.data) return <section className="card panel empty"><span className="empty-ico"><Icons.Inbox size={24} /></span>Nothing to show yet.</section>;
  return <>{children(state.data)}</>;
}
