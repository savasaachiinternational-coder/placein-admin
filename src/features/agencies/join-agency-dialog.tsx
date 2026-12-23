"use client";

import { useEffect, useState } from "react";
import { Field } from "@/components/ui";
import { api, type Session } from "@/lib/api";
import { requiredText } from "@/lib/validation";

// An agent account with no agency cannot use the agency-request API (it is for free users), so this goes to head office as an account ticket.
export function JoinAgencyDialog({ session, onClose, onSent }: { session: Session; onClose: () => void; onSent: (message: string) => void }) {
  const [agency, setAgency] = useState("");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);
  async function send(event: React.FormEvent) {
    event.preventDefault();
    const next = { agency: requiredText(agency, "Agency name"), message: requiredText(message, "Message", 3) };
    setErrors(next);
    if (next.agency || next.message) return;
    setBusy(true);
    setError("");
    try {
      const body = `${message.trim()}\n\nAgent: ${session.user.name} (${session.user.email})\nAgency to join: ${agency.trim()}`;
      await api("/api/tickets", { method: "POST", body: { subject: `Agency request: ${agency.trim()}`, category: "ACCOUNT", body, requesterType: "AGENCY", priority: "NORMAL" } });
      onSent("Request sent to PlaceIn head office. You can follow it under Support.");
    } catch (sendError) { setError(sendError instanceof Error ? sendError.message : "Could not send the request."); }
    finally { setBusy(false); }
  }
  return <div className="modal-scrim" onMouseDown={() => { if (!busy) onClose(); }}><form className="modal" role="dialog" aria-modal="true" aria-labelledby="join-agency-title" noValidate onMouseDown={(event) => event.stopPropagation()} onSubmit={send}>
    <h2 id="join-agency-title">Send an agency request</h2>
    <p>Tell head office which agency you work for. They will link your account, then Team, Approvals and Settings open for you.</p>
    {error && <div className="error-box" role="alert">{error}</div>}
    <Field label="Agency name" required error={errors.agency}><input value={agency} maxLength={120} placeholder="Harbour & Co" autoFocus onChange={(event) => { setAgency(event.target.value); setErrors((current) => ({ ...current, agency: "" })); }} /></Field>
    <Field label="Message" required error={errors.message}><textarea value={message} maxLength={2000} placeholder="Your role at the agency and who can confirm it" onChange={(event) => { setMessage(event.target.value); setErrors((current) => ({ ...current, message: "" })); }} /></Field>
    <div className="inline-actions"><button type="button" className="btn outline" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="btn gold" disabled={busy}>{busy ? "Sending…" : "Send request"}</button></div>
  </form></div>;
}
