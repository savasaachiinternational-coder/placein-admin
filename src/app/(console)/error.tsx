"use client";

import { useEffect } from "react";

/** Shown in place of one screen, so the sidebar and header keep working. */
export default function ScreenError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return <section className="card panel empty" role="alert"><b>This screen could not be shown</b><small>Your other screens still work. Try again, or open another page from the menu.</small><div style={{ marginTop: 12 }}><button type="button" className="btn gold" onClick={reset}>Try again</button></div></section>;
}
