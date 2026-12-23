"use client";

import { hue, initials } from "@/lib/format";

export function Avatar({ name, className = "" }: { name?: string; className?: string }) {
  return <span className={`ava sm ${hue(name)} ${className}`}>{initials(name)}</span>;
}

export function Who({ name, sub }: { name?: string; sub?: string }) {
  return <div className="who"><Avatar name={name} /><p><b>{name || "—"}</b>{sub && <small>{sub}</small>}</p></div>;
}
