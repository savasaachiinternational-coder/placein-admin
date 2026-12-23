"use client";

import { PickFirst } from "@/components/shared/pick-first";
import { Stat } from "@/components/shared/stat";
import { Avatar, Badge, Gate, Icons, Metrics, Table, Thumb } from "@/components/ui";
import { useQuery } from "@/hooks/use-query";
import { money, pretty } from "@/lib/format";
import { sameCurrency } from "@/lib/metrics";
import type { Go } from "@/types/console";

export function ProjectDetail({ id, go }: { id: string; go: Go }) {
  const state = useQuery(id ? `/api/projects/${id}` : null);
  if (!id) return <PickFirst path="/api/projects?pageSize=1" go={(value) => go("project", value)} label="project" />;
  return <Gate state={state}>{(row) => {
    const live = row.properties.filter((property: any) => property.publication === "LIVE").length;
    return <>
      <div className="crumb"><button onClick={() => go("projects")}>Projects</button> · {row.name}</div>
      <section className="project-hero" style={{ backgroundImage: `url(${row.imageUrl || "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80"})` }}>
        <div><Badge status="ACTIVE">{pretty(row.status || "Active")}</Badge><h1>{row.name}</h1><p><Icons.MapPin size={16} /> {row.area}, {row.city} · {row.agency.name}</p></div>
      </section>
      <Metrics><Stat icon="Building2" title="Units" value={row.units ?? "—"} note="In this project" /><Stat icon="House" title="Listings" value={row.properties.length} note={`${live} live now`} tone="green" /><Stat icon="Users" title="Assigned agents" value={row.agents.length} note="With project access" tone="purple" /><Stat icon="CircleDollarSign" title="Listed value" value={sameCurrency(row.properties, (property) => Number(property.price || 0)) || "Mixed"} note="Sum of listing prices" tone="orange" /></Metrics>
      <div className="grid two">
        <section className="card panel"><h2>About this project</h2><p className="muted" style={{ marginTop: 0 }}>{row.description || "No description yet."}</p>
          <h2 style={{ marginTop: 20 }}>Properties</h2><Table columns={["Property", "Reference", "Price", "Status"]} rows={row.properties.map((property: any) => [<div className="who" key={property.id}><Thumb url={property.coverUrl} /><p><b>{property.title}</b><small>{property.agent?.name || "Unassigned"}</small></p></div>, property.reference, money(property.price, property.currency), <Badge key="s" status={property.status}>{pretty(property.status)}</Badge>])} onRow={(index) => go("property", row.properties[index].id)} /></section>
        <section className="card panel"><h2>Assigned agents</h2>{row.agents.map((agent: any) => <button key={agent.id} className="list-row compact" onClick={() => go("agent", agent.id)}><Avatar name={agent.name} /><span className="stack-name"><b>{agent.name}</b><small>{pretty(agent.role)} · {agent.email}</small></span><Icons.ChevronRight size={16} /></button>)}{!row.agents.length && <div className="empty"><span className="empty-ico"><Icons.Users size={22} /></span>No agents assigned yet.</div>}</section>
      </div>
    </>;
  }}</Gate>;
}
