"use client";

import { useState } from "react";
import { Head } from "@/components/shared/head";
import { Badge, Field, Gate, Icons } from "@/components/ui";
import { useQuery } from "@/hooks/use-query";
import { api } from "@/lib/api";
import { pretty } from "@/lib/format";
import { requiredText } from "@/lib/validation";
import type { Go } from "@/types/console";

export function Projects({ go, notify }: { notify: (message: string) => void; go: Go }) {
  const state = useQuery("/api/projects?pageSize=12");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", city: "", area: "", description: "", units: "" });
  const [busy, setBusy] = useState(false);
  async function create() {
    if (requiredText(form.name, "Name") || requiredText(form.city, "City") || !(Number(form.units) > 0)) throw new Error("Name, city and a unit count above zero are required.");
    setBusy(true);
    try {
      const row = await api("/api/projects", { method: "POST", body: { ...form, units: Number(form.units), propertyTypes: 2 } });
      go("project", row.id);
    } finally { setBusy(false); }
  }
  return <><Head code="10 / 22" title="Projects" sub="Organise your properties into projects and control team access."><button className="btn gold" onClick={() => setOpen(true)}><Icons.Plus size={16} /> Create project</button></Head>
    {open && <section className="card panel stack"><Field label="Name" required><input value={form.name} placeholder="Lakeview Residences" onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field><Field label="City" required><input value={form.city} placeholder="Kuala Lumpur" onChange={(event) => setForm({ ...form, city: event.target.value })} /></Field><Field label="Area"><input value={form.area} placeholder="Desa ParkCity" onChange={(event) => setForm({ ...form, area: event.target.value })} /></Field><label>Description<textarea value={form.description} placeholder="What should the team know about this project?" onChange={(event) => setForm({ ...form, description: event.target.value })} /></label><Field label="Units" required><input value={form.units} inputMode="numeric" placeholder="24" onChange={(event) => setForm({ ...form, units: event.target.value })} /></Field><button className="btn gold" disabled={busy} onClick={() => create().catch((error) => notify(error.message))}>{busy ? "Saving…" : "Save project"}</button></section>}
    <Gate state={state}>{(data) => <><p className="muted">{data.data.length} projects</p><div className="project-grid">{data.data.map((row: any) => <article className="project card" key={row.id}><div className="project-img" style={{ backgroundImage: `url(${row.imageUrl || "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80"})` }}><Badge status="ACTIVE">{pretty(row.status || "Active")}</Badge></div><div><h2>{row.name}</h2><p><Icons.MapPin size={14} /> {row.area}, {row.city}</p><p>{row.description}</p><div className="project-meta"><b><Icons.House size={16} /> {row.listings} listings</b><b><Icons.Users size={16} /> {row.assignedAgents} agents</b></div><button className="btn gold" onClick={() => go("project", row.id)}>View project <Icons.ArrowRight size={16} /></button></div></article>)}</div></>}</Gate></>;
}
