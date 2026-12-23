"use client";

import { useState } from "react";
import { Head } from "@/components/shared/head";
import { Icons } from "@/components/ui";
import type { View } from "@/config/routes";
import { JoinAgencyDialog } from "@/features/agencies/join-agency-dialog";
import type { Session } from "@/lib/api";
import type { Notify } from "@/types/console";

export function NeedsAgency({ view, session, notify }: { view: View; session: Session; notify: Notify }) {
  const [joinOpen, setJoinOpen] = useState(false);
  const title = view === "team" ? "Team" : view === "approvals" ? "Approval queue" : "Agency settings";
  return <><Head title={title} /><section className="card panel empty"><span className="empty-ico"><Icons.Building2 size={24} /></span><b>{title} is available once you join an agency</b><small>Your account is not linked to an agency yet. Head office can add you, or you can send them a request.</small><button type="button" className="btn gold" style={{ marginTop: 12 }} onClick={() => setJoinOpen(true)}>Send an agency request</button></section>
    {joinOpen && <JoinAgencyDialog session={session} onClose={() => setJoinOpen(false)} onSent={(message) => { setJoinOpen(false); notify(message); }} />}</>;
}
