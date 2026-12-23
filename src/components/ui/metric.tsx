"use client";

import { Icon } from "./icon";

export function Metric({ icon, title, value, note, tone = "blue", onClick }: { icon: string; title: string; value: React.ReactNode; note?: string; tone?: string; onClick?: () => void }) {
  const body = <><div className={`stat-icon ${tone}`}><Icon name={icon} size={22} /></div><div><span>{title}</span><strong className={typeof value === "string" && value.length > 9 && /[a-z]/i.test(value) ? "long" : undefined}>{value}</strong>{note && <small>{note}</small>}</div></>;
  if (onClick) return <button type="button" className="stat card stat-link" onClick={onClick}>{body}</button>;
  return <div className="stat card">{body}</div>;
}

export function Metrics({ children, cols = 4 }: { children: React.ReactNode; cols?: 3 | 4 | 5 | 6 }) {
  return <div className={`stats ${cols === 5 ? "five" : cols === 6 ? "six" : cols === 3 ? "three" : ""}`}>{children}</div>;
}
