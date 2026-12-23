"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { QueryState } from "@/types/console";
import { queryCache } from "./query-cache";

export function useQuery(path: string | null) {
  const [state, setState] = useState<QueryState & { path: string | null }>(() => {
    const cached = path ? queryCache.get(path) : undefined;
    return { loading: Boolean(path) && cached === undefined, error: "", data: cached ?? null, path };
  });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return;
    let live = true;
    const cached = queryCache.get(path);
    setState((current) => cached !== undefined ? { loading: false, error: "", data: cached, path } : current.path === path && current.data ? { ...current, error: "" } : { loading: true, error: "", data: null, path });
    api(path).then((data) => { queryCache.set(path, data); if (live) setState({ loading: false, error: "", data, path }); })
      .catch((error: Error) => { if (live) setState({ loading: false, error: error.message, data: null, path }); });
    return () => { live = false; };
  }, [path, tick]);
  const cachedNow = path ? queryCache.get(path) : undefined;
  const ready = state.path === path ? state : { loading: Boolean(path) && cachedNow === undefined, error: "", data: cachedNow ?? null };
  return { loading: ready.loading, error: ready.error, data: ready.data, reload: () => setTick((value) => value + 1) };
}
