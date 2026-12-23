"use client";

import { useEffect, useState } from "react";

/** The value once typing pauses. Clearing the box, and the first value read from the URL, apply at once. */
export function useSettled(value: string, ready = true, delay = 300) {
  const [settled, setSettled] = useState<string | null>(null);
  useEffect(() => {
    if (!ready) return;
    if (settled === null || !value) { setSettled(value); return; }
    const timer = window.setTimeout(() => setSettled(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, ready]);
  return settled ?? value;
}
