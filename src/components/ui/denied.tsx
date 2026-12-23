"use client";

export function Denied({ text }: { text: string }) { return <section className="card panel denied"><h1>Permission denied</h1><p>{text}</p></section>; }
