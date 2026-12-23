"use client";

import { useState } from "react";
import { Icons } from "./icons";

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
    {view.map((item) => <tr key={item.index} className={`${onRow ? "clickable" : ""} ${active === item.index ? "on" : ""} ${chosen.includes(item.index) ? "picked" : ""}`} tabIndex={onRow ? 0 : undefined} aria-current={active === item.index || undefined} onClick={() => onRow?.(item.index)} onKeyDown={(event) => { if (!onRow || event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return; event.preventDefault(); onRow(item.index); }}>{picking && <td className="pick" onClick={(event) => event.stopPropagation()}><input type="checkbox" aria-label="Select row" checked={chosen.includes(item.index)} onChange={() => toggle(item.index)} /></td>}{item.row.map((cell, cellIndex) => <td key={cellIndex} className={typeof cell === "string" && cell.length > 42 ? "wrap" : typeof cell === "number" ? "num" : undefined}>{typeof cell === "number" ? cell.toLocaleString() : cell}</td>)}</tr>)}
  </tbody></table></div>;
}
