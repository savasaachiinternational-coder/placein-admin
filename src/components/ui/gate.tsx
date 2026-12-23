"use client";

import { Icons } from "./icons";

export function Gate({ state, children }: { state: { loading: boolean; error: string; data: any; reload?: () => void }; children: (data: any) => React.ReactNode }) {
  if (state.loading) return <div className="skeleton" aria-busy="true" aria-label="Loading records"><div className="sk title-sk" /><div className="sk-row"><div className="sk stat-sk" /><div className="sk stat-sk" /><div className="sk stat-sk" /><div className="sk stat-sk" /></div><div className="sk block-sk" /></div>;
  if (state.error) return <div className="error-box"><p>This page could not be loaded. {state.error}</p>{state.reload && <button type="button" className="btn outline sm" onClick={state.reload}>Retry</button>}</div>;
  if (!state.data) return <section className="card panel empty"><span className="empty-ico"><Icons.Inbox size={24} /></span>Nothing to show yet.</section>;
  return <>{children(state.data)}</>;
}
