"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { QueryState } from "@/types/console";
import { queryCache } from "./query-cache";

export function useAllRows(path: string | null) {
  const cacheKey = path ? `all:${path}` : null;
  const [state, setState] = useState<QueryState & { path: string | null }>(() => {
    const cached = cacheKey ? queryCache.get(cacheKey) : undefined;
    return { loading: Boolean(path) && cached === undefined, error: "", data: cached ?? null, path };
  });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path || !cacheKey) return;
    let live = true;
    const cached = queryCache.get(cacheKey);
    setState((current) => cached !== undefined ? { loading: false, error: "", data: cached, path } : current.path === path && current.data ? { ...current, error: "" } : { loading: true, error: "", data: null, path });
    const join = path.includes("?") ? "&" : "?";
    (async () => {
      const first = await api(`${path}${join}page=1&pageSize=100`);
      const rows = [...(first.data || [])];
      const pages = Math.min(50, Number(first.pageCount) || 1);
      for (let page = 2; page <= pages && live; page += 1) {
        const next = await api(`${path}${join}page=${page}&pageSize=100`);
        rows.push(...(next.data || []));
      }
      const data = { ...first, data: rows };
      queryCache.set(cacheKey, data);
      if (live) setState({ loading: false, error: "", data, path });
    })().catch((error: Error) => { if (live) setState({ loading: false, error: error.message, data: null, path }); });
    return () => { live = false; };
  }, [path, cacheKey, tick]);
  const cachedNow = cacheKey ? queryCache.get(cacheKey) : undefined;
  const ready = state.path === path ? state : { loading: Boolean(path) && cachedNow === undefined, error: "", data: cachedNow ?? null };
  return { loading: ready.loading, error: ready.error, data: ready.data, reload: () => setTick((value) => value + 1) };
}
