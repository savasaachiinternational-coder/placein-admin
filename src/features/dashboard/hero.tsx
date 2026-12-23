"use client";

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export function Hero({ name, sub, kpis, children }: { name: string; sub: string; code?: string; kpis: [React.ReactNode, string][]; children?: React.ReactNode }) {
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  return <section className="hero"><div><span className="hero-eyebrow"><i />{today}</span><h1>{greeting()}, <span>{name.split(" ")[0]}</span></h1><p>{sub}</p>{children && <div className="hero-actions">{children}</div>}</div>
    <div className="hero-kpis">{kpis.map(([value, label]) => <div key={label}><b>{value}</b><span>{label}</span></div>)}</div></section>;
}
