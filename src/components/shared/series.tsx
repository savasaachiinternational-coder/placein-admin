"use client";

import { Bars } from "@/components/ui";

export function Series({ series, label, field }: { series: any[]; label: string; field?: string }) {
  return <section className="card panel"><h2>{label}</h2><Bars series={series || []} field={field} /></section>;
}
