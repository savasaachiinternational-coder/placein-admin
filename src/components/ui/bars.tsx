"use client";

export function Bars({ series, field = "views" }: { series: any[]; field?: string }) {
  const value = (point: any) => Number(point[field] || point.views || point.enquiries || 0);
  const max = Math.max(1, ...series.map(value));
  const total = series.reduce((sum, point) => sum + value(point), 0);
  const label = (date?: string) => date ? new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
  return <div className="chart"><div className="chart-summary"><strong>{total.toLocaleString()}</strong><span>total across {series.length} days · peak {max.toLocaleString()}</span></div><div className="bars">{series.map((point, index) => <i key={point.date} style={{ height: `${Math.max(4, (value(point) / max) * 100)}%`, animationDelay: `${index * 0.02}s` }}><em>{value(point).toLocaleString()}<small>{label(point.date)}</small></em></i>)}</div><div className="axis"><span>{label(series[0]?.date)}</span><span>{label(series[Math.floor(series.length / 2)]?.date)}</span><span>{label(series[series.length - 1]?.date)}</span></div></div>;
}
