"use client";

import { useState } from "react";
import { Head } from "@/components/shared/head";
import { Stat } from "@/components/shared/stat";
import { Avatar, Badge, Gate, Icons, Metrics, Note, Pager, Select, Table, Who } from "@/components/ui";
import { useQuery } from "@/hooks/use-query";
import { useSettled } from "@/hooks/use-settled";
import { useUrlList } from "@/hooks/use-url-list";
import { downloadCsv } from "@/lib/api";
import { day, pretty } from "@/lib/format";
import type { Go, Notify } from "@/types/console";

export function Users({ go, countryQuery, notify }: { go: Go; countryQuery: string; notify: Notify }) {
  const list = useUrlList(["q", "status", "page", "sort", "order"]);
  const search = useSettled(list.values.q, list.ready);
  const page = Number(list.values.page || 1);
  const state = useQuery(list.ready ? `/api/users?page=${page}&pageSize=10&q=${encodeURIComponent(search)}&status=${list.values.status}&sort=${list.values.sort}&order=${list.values.order}${countryQuery ? `&${countryQuery}` : ""}` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  const [picked, setPicked] = useState(0);
  const sortKeys = ["name", "", "", "", "", "date", "status"];
  const filtered = Boolean(list.values.q || list.values.status);
  return <><Head code="11 / 24" title="Users" sub="Property seekers using PlaceIn — separate from agencies and agents."><span className="badge slate">Free accounts · No billing</span><button className="btn outline" onClick={() => downloadCsv("users").catch((error) => notify(error.message))}><Icons.Download size={16} /> Export</button></Head>
    <Note>This directory lists registered accounts. Guest usage appears in app analytics. Search, filters and pages run on the server.</Note>
    <div className="filters"><input aria-label="Search users" value={list.values.q} placeholder="Search by name or email" onChange={(event) => list.setValue("q", event.target.value)} /><Select label="Status" value={list.values.status} set={(value) => list.setValue("status", value)} options={["", "ACTIVE", "DELETION_REQUESTED", "DEACTIVATED"]} labels={["Account status", "Active", "Deletion requested", "Deactivated"]} />{filtered && <button className="btn ghost sm" onClick={list.clear}>Clear filters</button>}</div>
    <Gate state={view}>{(data) => {
      const current = data.data[picked] || data.data[0];
      return <><Metrics><Stat icon="Users" title="Registered users" value={data.registeredUsers} note="Current accounts" /><Stat icon="Filter" title="Matching filter" value={data.filteredCount} note="This search" tone="purple" /><Stat icon="UserPlus" title="On this page" value={data.data.length} note={`Page ${data.page}`} tone="green" /><Stat icon="Shield" title="Deletion requests" value={data.deletionRequests ?? 0} note="All accounts" tone="orange" /></Metrics>
        <div className="split"><div><Table active={picked} empty="No users match. Clear filters" sort={sortKeys.includes(list.values.sort) ? { index: sortKeys.indexOf(list.values.sort), dir: list.values.order === "asc" ? "asc" : "desc" } : null} onSort={(index) => { const key = sortKeys[index]; if (!key) return; list.setValue("order", list.values.sort === key && list.values.order !== "asc" ? "asc" : "desc"); list.setValue("sort", key); }} columns={["User", "Country", "Enquiries", "Offers", "Appointments", "Last active", "Status"]} rows={data.data.map((row: any) => [<Who key={row.id} name={row.name} sub={row.email} />, row.countryName, row._count.enquiries, row._count.offers, row._count.appointments, day(row.lastActivityAt), <Badge key="s" status={row.status}>{pretty(row.status)}</Badge>])} onRow={setPicked} /><Pager data={data} page={page} setPage={(value) => list.setValue("page", String(value))} /></div>
          {current && <aside className="card rail"><Avatar name={current.name} /><h2>{current.name}</h2><p className="muted">{current.email} · {current.countryName}</p><div className="kv"><span>Enquiries</span><b>{current._count.enquiries}</b><span>Offers</span><b>{current._count.offers}</b><span>Appointments</span><b>{current._count.appointments}</b><span>Status</span><b>{pretty(current.status)}</b></div><button className="btn gold" onClick={() => go("user", current.id)}>Open user profile</button><button className="btn outline" onClick={() => go("offers")}>View buyer activity</button></aside>}
        </div></>;
    }}</Gate></>;
}
