"use client";

import { Table } from "@/components/ui";
import { clock } from "@/lib/format";

export function Breakdown({ title, rows }: { title: string; rows: any[] }) {
  const list = rows || [];
  return <section className="card panel"><h2>{title}</h2><Table columns={["Name", "Views", "Unique viewers", "Watch time", "Finished", "Likes", "Saves", "Shares", "Enquiries", "Viewings"]} rows={list.map((row) => [row.name, row.views || 0, row.uniqueViewers || 0, clock(row.watchTimeSec), row.completions || 0, row.likes || 0, row.saves || 0, row.shares || 0, row.enquiries || 0, row.viewings || 0])} /></section>;
}
