"use client";

import { useEffect, useRef, useState } from "react";
import { Head } from "@/components/shared/head";
import { Field, Gate } from "@/components/ui";
import { useQuery } from "@/hooks/use-query";
import { api, uploadFile } from "@/lib/api";
import { emailError, phoneError, requiredText } from "@/lib/validation";
import type { Notify } from "@/types/console";

export function AgencySettings({ notify, setDirty }: { notify: Notify; setDirty?: (value: boolean) => void }) {
  const state = useQuery("/api/auth/me");
  const agency = useQuery(state.data?.agencyId ? `/api/agencies/${state.data.agencyId}` : null);
  const [form, setForm] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const saved = useRef("");
  useEffect(() => {
    if (agency.data && !form) {
      const next = { name: agency.data.name, email: agency.data.email, phone: agency.data.phone, description: agency.data.description || "", city: agency.data.city, address: agency.data.address, ...agency.data.settings };
      setForm(next);
      saved.current = JSON.stringify(next);
    }
  }, [agency.data, form]);
  const dirty = Boolean(form && saved.current && JSON.stringify(form) !== saved.current);
  useEffect(() => { setDirty?.(dirty); return () => setDirty?.(false); }, [dirty]);
  async function save() {
    const email = emailError(form.email);
    const phone = phoneError(form.phone, agency.data?.countryCode);
    if (requiredText(form.name, "Name") || email || phone) { notify(email || phone || "Name is required."); return; }
    setBusy(true);
    try { await api(`/api/agencies/${agency.data.id}`, { method: "PATCH", body: form }); saved.current = JSON.stringify(form); setDirty?.(false); notify("Agency settings saved."); agency.reload(); }
    catch (error) { notify(error instanceof Error ? error.message : "Could not save"); }
    finally { setBusy(false); }
  }
  return <><Head code="16 / 22" title="Agency settings" sub="Manage your agency profile, defaults and preferences." />
    <Gate state={agency}>{(row) => form && <div className="settings-layout"><section className="card panel stack"><h2>Agency profile</h2>{dirty && <div className="banner">You have unsaved changes.</div>}<div className="field-grid"><Field label="Name" required><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field><Field label="Email" required><input value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></Field><Field label="Phone" required><input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></Field><label>City<input value={form.city || ""} onChange={(event) => setForm({ ...form, city: event.target.value })} /></label><label>Timezone<select value={form.timezone || "Asia/Kuala_Lumpur"} onChange={(event) => setForm({ ...form, timezone: event.target.value })}><option>Asia/Kuala_Lumpur</option><option>Asia/Singapore</option><option>Asia/Jakarta</option><option>Asia/Bangkok</option><option>UTC</option></select></label><label>Currency<input value={form.currency || ""} onChange={(event) => setForm({ ...form, currency: event.target.value })} /></label><label>Reminder hours<input type="number" min="1" value={form.reminderHours ?? 2} onChange={(event) => setForm({ ...form, reminderHours: event.target.value })} /></label><label className="full">Address<input value={form.address || ""} onChange={(event) => setForm({ ...form, address: event.target.value })} /></label></div><label>Description<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label><label>Agency logo<input type="file" accept="image/*" onChange={async (event) => { const file = event.target.files?.[0]; if (!file) return; try { const uploaded = await uploadFile(file); setForm((current: any) => ({ ...current, logoUrl: uploaded.url })); } catch (error) { notify(error instanceof Error ? error.message : "Logo upload failed"); } }} />{form.logoUrl ? <img className="agency-logo" src={form.logoUrl} alt="Agency logo" /> : null}</label><button className="btn gold" disabled={busy || !dirty} onClick={save}>{busy ? "Saving…" : "Save settings"}</button>{row.financeHidden ? <p className="muted">Subscription invoices are hidden for this login.</p> : <p className="muted">This agency sees only its own records. Head office keeps the billing ledger.</p>}</section>
      <section className="card panel stack"><h2>Preferences</h2>{([["requireApproval", "Require manager approval before publishing", "Listings and reels must be approved by a manager."], ["enforceImageQuality", "Enforce photo quality", "Photos must meet 1600×1200 before they can be published."], ["notifyEnquiries", "New enquiries", "Get notified when someone enquires about a property."], ["notifyAppointments", "Appointment bookings", "Get notified about new and updated appointments."], ["notifyTeam", "Team activity", "Get notified about key team actions."]] as const).map(([key, label, help]) => <button key={key} className="toggle-row" onClick={() => setForm({ ...form, [key]: !form[key] })}><span>{label}<small>{help}</small></span><i className={form[key] ? "on" : ""}><b /></i></button>)}</section></div>}</Gate></>;
}
