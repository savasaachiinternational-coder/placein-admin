"use client";

import { tone } from "@/lib/format";

export function Badge({ children, status }: { children: React.ReactNode; status?: string }) {
  return <span className={`badge ${tone(status)}`}>{children}</span>;
}
