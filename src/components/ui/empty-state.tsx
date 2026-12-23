"use client";

import { Icons } from "./icons";

export function EmptyState({ icon, title, text, action }: { icon: keyof typeof Icons; title: string; text: string; action?: React.ReactNode }) {
  const Glyph = Icons[icon] as React.ComponentType<{ size?: number }>;
  return <section className="card panel empty"><span className="empty-ico"><Glyph size={24} /></span><b>{title}</b><small>{text}</small>{action && <div style={{ marginTop: 12 }}>{action}</div>}</section>;
}
