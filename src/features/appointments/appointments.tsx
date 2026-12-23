"use client";

import { useEffect, useState } from "react";
import { Head } from "@/components/shared/head";
import { SearchPicker, type PickerOption } from "@/components/shared/search-picker";
import { Stat } from "@/components/shared/stat";
import { Badge, Gate, Icons, Metrics, Pager, Select, Table } from "@/components/ui";
import { screenLabel } from "@/config/navigation";
import { useAllRows } from "@/hooks/use-all-rows";
import { useQuery } from "@/hooks/use-query";
import { useUrlList } from "@/hooks/use-url-list";
import { api, type Session } from "@/lib/api";
import { day, pretty, tone, when } from "@/lib/format";
import type { Go } from "@/types/console";

function addDays(date: Date, count: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + count);
  return next;
}

function mondayOf(date: Date) {
  const start = addDays(date, -((date.getDay() + 6) % 7));
  start.setHours(0, 0, 0, 0);
  return start;
}

export function Appointments({ notify, session, go }: { notify: (s: string) => void; session: Session; go: Go }) {
  const staff = session.user.kind === "staff";
  const list = useUrlList(["page"]);
  const page = Number(list.values.page || 1);
  const [mode, setMode] = useState(staff ? "list" : "week");
  const [weekStart, setWeekStart] = useState(() => mondayOf(new Date()));
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const week = useAllRows(mode === "week" ? `/api/appointments?from=${weekStart.toISOString()}&to=${addDays(weekStart, 7).toISOString()}` : null);
  const paged = useQuery(mode === "list" && list.ready ? `/api/appointments?page=${page}&pageSize=10` : null);
  const state = mode === "week" ? week : paged;
  const view = mode === "week" || list.ready ? state : { loading: true, error: "", data: null, reload: state.reload };
  const [customer, setCustomer] = useState<PickerOption | null>(null);
  const [property, setProperty] = useState<PickerOption | null>(null);
  const [form, setForm] = useState({ kind: "VIEWING", startsAt: "" });
  const [showForm, setShowForm] = useState(false);
  const [pickedId, setPickedId] = useState("");
  const [newTime, setNewTime] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { setNewTime(""); }, [pickedId]);
  async function create() {
    if (!customer || !property || !form.startsAt) { notify("Choose a customer, a property and a time."); return; }
    setBusy(true);
    try {
      const startsAt = new Date(form.startsAt);
      await api("/api/appointments", { method: "POST", body: { kind: form.kind, freeUserId: customer.id, propertyId: property.id, startsAt: startsAt.toISOString(), status: "CONFIRMED" } });
      notify("Appointment booked.");
      setShowForm(false); setCustomer(null); setProperty(null); setForm({ kind: "VIEWING", startsAt: "" });
      setWeekStart(mondayOf(startsAt));
      state.reload();
    } catch (error) { notify(error instanceof Error ? error.message : "Could not book"); }
    finally { setBusy(false); }
  }
  async function setStatus(id: string, status: string, startsAt?: string) {
    setBusy(true);
    try { await api(`/api/appointments/${id}`, { method: "PATCH", body: { status, startsAt: startsAt ? new Date(startsAt).toISOString() : undefined, reason: startsAt ? "Rescheduled" : `Marked ${status}` } }); notify(startsAt ? "New time saved." : `Appointment ${pretty(status).toLowerCase()}.`); setNewTime(""); state.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not update"); }
    finally { setBusy(false); }
  }
  return <><Head code={screenLabel(staff, "20", "15")} title={staff ? "Appointments overview" : "Appointments"} sub="Viewings, video calls and office visits. Times keep the property timezone. Confirmed bookings cannot overlap the same agent."><button className="btn gold" onClick={() => setShowForm((open) => !open)}><Icons.Plus size={16} /> New appointment</button></Head>
    {showForm && <section className="card panel stack"><h2>New appointment</h2><div className="filters"><Select label="Type" value={form.kind} set={(kind) => setForm({ ...form, kind })} options={["VIEWING", "VIDEO_CALL", "OFFICE"]} /><SearchPicker label="Customer" placeholder="Search customers" path={(search) => `/api/appointments/customers?q=${encodeURIComponent(search)}`} option={(row) => ({ id: row.id, label: row.name, detail: row.email })} value={customer} onPick={setCustomer} /><SearchPicker label="Property" placeholder="Search properties" path={(search) => `/api/properties?page=1&pageSize=10&q=${encodeURIComponent(search)}`} option={(row) => ({ id: row.id, label: row.title, detail: row.reference })} value={property} onPick={setProperty} /><input type="datetime-local" aria-label="Date and time" value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} /><button className="btn gold" disabled={busy} onClick={create}>{busy ? "Booking…" : "Book"}</button></div><p>The appointment is attached to the property’s agency. Two confirmed bookings for the same agent inside one hour are rejected.</p></section>}
    <Gate state={view}>{(data) => {
      const rows = data.data || [];
      const current = rows.find((row: any) => row.id === pickedId) || rows[0];
      const summary = data.summary || {};
      const onDay = (date: Date) => rows.filter((row: any) => new Date(row.startsAt).toDateString() === date.toDateString());
      return <>
        <Metrics><Stat icon="CalendarDays" title="Requested" value={summary.requested ?? "—"} note="All bookings" /><Stat icon="CircleCheck" title="Confirmed" value={summary.confirmed ?? "—"} note="All bookings" tone="green" /><Stat icon="CalendarCheck" title="Completed" value={summary.completed ?? "—"} note="A viewing is not a purchase" tone="purple" /><Stat icon="CircleX" title="Cancelled" value={summary.cancelled ?? "—"} note="All bookings" tone="red" /></Metrics>
        <div className="filters"><span className="muted">Times are shown in your local time.</span><button className={`btn sm ${mode === "list" ? "gold" : "outline"}`} onClick={() => setMode("list")}>List</button><button className={`btn sm ${mode === "week" ? "gold" : "outline"}`} onClick={() => setMode("week")}>Week</button>{mode === "week" && <><button className="btn outline sm" aria-label="Previous week" onClick={() => setWeekStart(addDays(weekStart, -7))}><Icons.ChevronLeft size={14} /></button><button className="btn outline sm" onClick={() => setWeekStart(mondayOf(new Date()))}>This week</button><button className="btn outline sm" aria-label="Next week" onClick={() => setWeekStart(addDays(weekStart, 7))}><Icons.ChevronRight size={14} /></button></>}</div>
        <div className="split"><div>
          {mode === "week" ? <div className="cal-scroll"><div className="cal"><b /><b>Mon</b><b>Tue</b><b>Wed</b><b>Thu</b><b>Fri</b><b>Sat</b><b>Sun</b><span>Week of {day(weekStart.toISOString())}</span>{days.map((date) => <span className="slot" key={date.toISOString()}>{date.getDate()}{onDay(date).map((row: any) => { return <button key={row.id} className={`event ${tone(row.status)}`} aria-pressed={current?.id === row.id} onClick={() => setPickedId(row.id)}>{new Date(row.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} {row.customer?.name}</button>; })}{!onDay(date).length && <em> </em>}</span>)}</div></div> : <Table active={rows.indexOf(current)} columns={["When", "Property", "Agency / agent", "Customer", "Type", "Status"]} rows={rows.map((row: any) => [when(row.startsAt), row.property?.title || "—", <span key="a" className="stack-name"><b>{row.agency?.name || "—"}</b><small>{row.agent?.name || "Unassigned"}</small></span>, row.customer?.name, pretty(row.kind), <Badge key="s" status={row.status}>{pretty(row.status)}</Badge>])} onRow={(index) => setPickedId(rows[index].id)} />}
          {mode === "list" && <Pager data={data} page={page} setPage={(next) => list.setValue("page", String(next))} />}
        </div>
          <aside className="card rail">{current ? <>
            <div className="panel-head"><div><h2>{current.property?.title || "Appointment"}</h2><p className="muted">{pretty(current.kind)} · {current.timezone}</p></div><Badge status={current.status}>{pretty(current.status)}</Badge></div>
            <div className="kv"><span>When</span><b>{when(current.startsAt)}</b><span>Timezone</span><b>{current.timezone}</b><span>Customer</span><b>{current.customer?.name}</b><span>Agency</span><b>{current.agency?.name || "—"}</b><span>Agent</span><b>{current.agent?.name || "—"}</b></div>
            <div className="inline-actions"><button className="btn gold" disabled={busy || current.status === "CONFIRMED"} onClick={() => setStatus(current.id, "CONFIRMED")}>Confirm</button><input type="datetime-local" aria-label="New time" value={newTime} onChange={(event) => setNewTime(event.target.value)} /><button className="btn outline" disabled={busy || !newTime} onClick={() => setStatus(current.id, "REQUESTED", newTime)}>Save new time</button><button className="btn danger" disabled={busy} onClick={() => { if (window.confirm("Decline this appointment?")) setStatus(current.id, "CANCELLED"); }}>Decline</button></div>
            <div className="stack" style={{ marginTop: 10 }}>{current.property?.id && <button className="btn outline" onClick={() => go("property", current.property.id)}>View property</button>}{staff && current.agency?.id && <button className="btn outline" onClick={() => go("agency", current.agency.id)}>View agency</button>}{staff && current.customer?.id && <button className="btn outline" onClick={() => go("user", current.customer.id)}>View user</button>}</div>
            <p className="muted">A completed viewing does not confirm a property purchase.</p>
          </> : <div className="empty"><span className="empty-ico"><Icons.Inbox size={24} /></span><small>{mode === "week" ? "No appointments this week." : "No appointments yet."}</small></div>}</aside></div>
      </>;
    }}</Gate></>;
}
