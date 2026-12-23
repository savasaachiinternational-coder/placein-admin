"use client";

export function Page({ title, sub, actions, crumb }: { code?: string; title: string; sub?: string; actions?: React.ReactNode; crumb?: React.ReactNode }) {
  return <div className="page-head"><div>{crumb}<h1>{title}</h1>{sub && <p>{sub}</p>}</div><div className="page-actions">{actions}</div></div>;
}
