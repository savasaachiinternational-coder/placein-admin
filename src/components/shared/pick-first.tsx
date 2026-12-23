"use client";

import { useEffect } from "react";
import { Gate } from "@/components/ui";
import { useQuery } from "@/hooks/use-query";

export function PickFirst({ path, go, label }: { path: string; go: (id: string) => void; label: string }) {
  const state = useQuery(path);
  useEffect(() => { const id = state.data?.data?.[0]?.id || state.data?.id; if (id) go(id); }, [state.data, go]);
  return <Gate state={state}>{() => <section className="card panel">Opening the first {label}…</section>}</Gate>;
}
