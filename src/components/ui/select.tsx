"use client";

import { pretty } from "@/lib/format";

export function Select({ label, value, set, options, labels }: { label?: string; value: string; set: (value: string) => void; options: string[]; labels?: string[] }) {
  return <select aria-label={label} value={value} onChange={(event) => set(event.target.value)}>{options.map((option, index) => <option key={option || "any"} value={option}>{labels?.[index] || (option ? pretty(option) : "All")}</option>)}</select>;
}
