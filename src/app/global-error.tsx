"use client";

import "@/styles/globals.css";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return <html lang="en"><body><main style={{ maxWidth: 520, margin: "18vh auto", padding: 20 }}><section className="card panel empty" role="alert"><b>PlaceIn could not load</b><small>Try again. If it keeps happening, contact support.</small><div style={{ marginTop: 12 }}><button type="button" className="btn gold" onClick={reset}>Try again</button></div></section></main></body></html>;
}
