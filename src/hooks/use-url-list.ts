"use client";

import { useEffect, useRef, useState } from "react";

export function useUrlList(keys: string[]) {
  const keyId = keys.join("|");
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(keys.map((key) => [key, ""])));
  const [ready, setReady] = useState(false);
  const hydrated = useRef(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    hydrated.current = false;
    setValues(Object.fromEntries(keys.map((key) => [key, params.get(key) || ""])));
    setReady(true);
  }, [keyId]);
  useEffect(() => {
    if (!ready) return;
    if (!hydrated.current) {
      hydrated.current = true;
      return;
    }
    const params = new URLSearchParams(window.location.search);
    for (const [name, item] of Object.entries(values)) {
      if (!item) params.delete(name);
      else params.set(name, item);
    }
    const query = params.toString();
    const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}`;
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) window.history.replaceState(null, "", nextUrl);
  }, [values, ready]);
  function setValue(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value, ...(key === "page" ? {} : { page: "1" }) }));
  }
  function clear() {
    setValues(Object.fromEntries(keys.map((key) => [key, ""])));
  }
  return { values, setValue, clear, ready };
}
