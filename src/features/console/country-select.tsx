"use client";

import { Icons } from "@/components/ui";
import { useQuery } from "@/hooks/use-query";

export function CountrySelect({ value, setValue }: { value: string; setValue: (value: string) => void }) {
  const state = useQuery("/api/platform/countries");
  const rows = state.data || [];
  return <div className="country"><Icons.Globe2 size={16} /><select value={value} onChange={(event) => setValue(event.target.value)}><option value="">All countries</option>{rows.map((row: any) => <option key={row.code} value={row.code}>{row.name}</option>)}</select></div>;
}
