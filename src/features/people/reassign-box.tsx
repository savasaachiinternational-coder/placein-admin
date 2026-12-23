"use client";

export function ReassignBox({ colleagues, self, target, setTarget, reason, setReason, onSave }: { colleagues: any[]; self: string; target: string; setTarget: (v: string) => void; reason: string; setReason: (v: string) => void; onSave: () => void }) {
  const options = colleagues.filter((row) => row.id !== self && row.status === "ACTIVE");
  return <section className="card panel stack"><h2>When this agent leaves</h2><p>Open listings, enquiries, future appointments and projects move to another person in the same agency.</p><select value={target} onChange={(event) => setTarget(event.target.value)}><option value="">Choose a colleague</option>{options.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select>{!options.length && <p className="muted">No other active colleague is in this agency.</p>}<textarea value={reason} onChange={(event) => setReason(event.target.value)} /><button className="btn outline" onClick={onSave}>Reassign and deactivate</button></section>;
}
