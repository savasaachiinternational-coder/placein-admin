"use client";

import { useEffect, useState } from "react";
import { Head } from "@/components/shared/head";
import { Avatar, Badge, ConfirmDialog, Field, Gate, Icons, Pager, Select, Table, Who } from "@/components/ui";
import { useQuery } from "@/hooks/use-query";
import { useSettled } from "@/hooks/use-settled";
import { useUrlList } from "@/hooks/use-url-list";
import { api, downloadCsv, type Session } from "@/lib/api";
import { day, pretty } from "@/lib/format";
import { emailError, phoneError, requiredText } from "@/lib/validation";
import type { Go, Notify } from "@/types/console";

export function Agencies({ go, countryQuery, session, notify }: { go: Go; countryQuery: string; session: Session; notify: Notify }) {
  const list = useUrlList(["q", "status", "payment", "page", "sort", "order"]);
  const search = useSettled(list.values.q, list.ready);
  const page = Number(list.values.page || 1);
  const countries = useQuery("/api/platform/countries");
  const state = useQuery(list.ready ? `/api/agencies?page=${page}&pageSize=10&q=${encodeURIComponent(search)}&status=${list.values.status}&payment=${list.values.payment}&sort=${list.values.sort}&order=${list.values.order}${countryQuery ? `&${countryQuery}` : ""}` : null);
  const view = list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  const blank = { name: "", countryCode: "", city: "", address: "", email: "", phone: "" };
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [pending, setPending] = useState<"" | "ACTIVE" | "SUSPENDED">("");
  const [reason, setReason] = useState("");
  const filtered = Boolean(list.values.q || list.values.status || list.values.payment);
  // Selection holds row positions, so a new page, filter or sort must clear it before a bulk action.
  useEffect(() => { setSelected([]); setPicked(0); }, [page, list.values.q, list.values.status, list.values.payment, list.values.sort, list.values.order, countryQuery]);
  const sortKeys = ["name", "country", "", "", "", "", "status", ""];
  function onSort(index: number) {
    const key = sortKeys[index];
    if (!key) return;
    const order = list.values.sort === key && list.values.order !== "asc" ? "asc" : "desc";
    list.setValue("sort", key);
    list.setValue("order", order);
  }
  function problems() {
    const next = {
      name: requiredText(form.name, "Name"),
      countryCode: form.countryCode ? "" : "Country is required.",
      city: requiredText(form.city, "City"),
      address: requiredText(form.address, "Address"),
      email: emailError(form.email),
      phone: phoneError(form.phone, form.countryCode),
    };
    setErrors(next);
    return Object.values(next).some(Boolean);
  }
  async function create() {
    if (problems()) return;
    setBusy(true);
    try {
      const row = await api("/api/agencies", { method: "POST", body: form });
      notify("Agency created.");
      setForm(blank);
      setShowForm(false);
      go("agency", row.id);
    } catch (error) { notify(error instanceof Error ? error.message : "Could not create"); }
    finally { setBusy(false); }
  }
  async function bulk(next: "ACTIVE" | "SUSPENDED") {
    const rows = selected.map((index) => state.data?.data?.[index]).filter(Boolean);
    if (!rows.length || reason.trim().length < 3) return;
    setBusy(true);
    const results = await Promise.allSettled(rows.map((row: any) => api(`/api/agencies/${row.id}/status`, { method: "POST", body: { status: next, reason } })));
    setBusy(false);
    setPending("");
    setReason("");
    setSelected([]);
    const failed = results.filter((result) => result.status === "rejected").length;
    notify(failed ? `${rows.length - failed} updated. ${failed} could not be changed.` : `${rows.length} ${rows.length === 1 ? "agency" : "agencies"} updated.`);
    state.reload();
  }
  return <><Head code="02 / 24" title="Agencies" sub="Manage agency accounts, listings and monthly fee payments.">
    {session.user.role !== "MAINTENANCE" && <button className="btn gold" onClick={() => setShowForm((open) => !open)}><Icons.Plus size={16} /> Invite agency</button>}
    <button className="btn outline" onClick={() => downloadCsv("agencies").catch((error) => notify(error.message))}><Icons.Download size={16} /> Export</button>
  </Head>
    {showForm && <section className="card panel stack"><h2>Invite an agency</h2><div className="field-grid">
      <Field label="Name" required error={errors.name}><input value={form.name} placeholder="Harbour & Co" onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
      <Field label="Email" required error={errors.email}><input value={form.email} placeholder="hello@harbour.com" onChange={(event) => setForm({ ...form, email: event.target.value })} /></Field>
      <Field label="Phone" required error={errors.phone}><input value={form.phone} placeholder="+60 12 345 6789" onChange={(event) => setForm({ ...form, phone: event.target.value })} /></Field>
      <Field label="Country" required error={errors.countryCode}><select value={form.countryCode} onChange={(event) => setForm({ ...form, countryCode: event.target.value })}><option value="">Choose a country</option>{(countries.data || []).filter((row: any) => row.active !== false).map((row: any) => <option key={row.code} value={row.code}>{row.name}</option>)}</select></Field>
      <Field label="City" required error={errors.city}><input value={form.city} placeholder="Penang" onChange={(event) => setForm({ ...form, city: event.target.value })} /></Field>
      <Field label="Address" required error={errors.address} className="full"><input value={form.address} placeholder="1 Beach Street" onChange={(event) => setForm({ ...form, address: event.target.value })} /></Field>
    </div><button className="btn gold" disabled={busy} onClick={create}>{busy ? "Creating…" : "Create agency"}</button></section>}
    <div className="filters"><input aria-label="Search agencies" value={list.values.q} placeholder="Search agency name or reference" onChange={(event) => list.setValue("q", event.target.value)} /><Select label="Status" value={list.values.status} set={(value) => list.setValue("status", value)} options={["", "ACTIVE", "REVIEW", "RESTRICTED", "SUSPENDED", "DEACTIVATED"]} labels={["Account status", "Active", "Review", "Restricted", "Suspended", "Archived"]} /><Select label="Payment" value={list.values.payment} set={(value) => list.setValue("payment", value)} options={["", "ACTIVE", "TRIAL", "PAST_DUE", "OVERDUE"]} labels={["Payment status", "Active", "Trial", "Past due", "Overdue"]} />{filtered && <button className="btn ghost sm" onClick={list.clear}>Clear filters</button>}</div>
    <Gate state={view}>{(data) => {
      const current = data.data[picked] || data.data[0];
      return <div className="split"><div>
        {selected.length > 0 && session.user.role === "SUPER_ADMIN" && <div className="bulk-bar"><b>{selected.length} selected</b><button className="btn ghost sm" onClick={() => setSelected([])}>Clear</button><button className="btn outline sm" onClick={() => setPending("ACTIVE")}>Activate</button><button className="btn danger sm" onClick={() => setPending("SUSPENDED")}>Suspend</button></div>}
        <Table active={picked} selected={session.user.role === "SUPER_ADMIN" ? selected : undefined} onSelect={session.user.role === "SUPER_ADMIN" ? setSelected : undefined} empty="No agencies match. Clear filters" sort={sortKeys.includes(list.values.sort) ? { index: sortKeys.indexOf(list.values.sort), dir: list.values.order === "asc" ? "asc" : "desc" } : null} onSort={onSort} columns={["Agency", "Country", "Agents", "Live homes", "Plan", "Payment", "Account", ""]} rows={data.data.map((row: any) => [<Who key={row.id} name={row.name} sub={row.code} />, row.country, row.agentCount, row.availableProperties, row.plan || "Hidden", <Badge key="pay" status={row.paymentStatus || "ACTIVE"}>{pretty(row.paymentStatus || "Hidden")}</Badge>, <Badge key="st" status={row.status}>{pretty(row.status)}</Badge>, <button key="v" className="btn outline sm" onClick={(event) => { event.stopPropagation(); go("agency", row.id); }}>View</button>])} onRow={setPicked} /><Pager data={data} page={page} setPage={(value) => list.setValue("page", String(value))} />
      </div>
        {current && <aside className="card rail"><Avatar name={current.name} /><h2>{current.name}</h2><p className="muted">{current.country} · {current.code}</p><div className="kv"><span>Agents</span><b>{current.agentCount}</b><span>Live homes</span><b>{current.availableProperties}</b><span>Plan</span><b>{current.plan || "Hidden"}</b><span>Payment</span><b>{pretty(current.paymentStatus || "Hidden")}</b><span>Joined</span><b>{day(current.joinedAt)}</b></div><button className="btn gold" onClick={() => go("agency", current.id)}>Open agency profile</button></aside>}
      </div>;
    }}</Gate>
    {pending && <ConfirmDialog title={pending === "SUSPENDED" ? "Suspend selected agencies?" : "Activate selected agencies?"} body="This is written to the audit log. You can undo it from the notice if you are still on this page." reason={reason} onReason={setReason} danger={pending === "SUSPENDED"} busy={busy} confirmLabel={pending === "SUSPENDED" ? "Suspend" : "Activate"} onCancel={() => { setPending(""); setReason(""); }} onConfirm={() => bulk(pending)} />}
  </>;
}
