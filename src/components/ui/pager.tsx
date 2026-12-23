"use client";

import { Icons } from "./icons";

export function Pager({ data, page, setPage, pageSize, setPageSize }: { data: any; page: number; setPage: (n: number) => void; pageSize?: number; setPageSize?: (n: number) => void }) {
  const sizer = setPageSize && <label className="page-size">Rows<select aria-label="Rows per page" value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}>{[10, 20, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}</select></label>;
  const total = Number(data?.total || 0);
  const from = total ? (Number(data.page || page) - 1) * Number(data.pageSize || pageSize || total) + 1 : 0;
  const to = total ? Math.min(total, Number(data.page || page) * Number(data.pageSize || pageSize || total)) : 0;
  const pages = Number(data?.pageCount || 1);
  return <div className="pager"><span>{total ? `Showing ${from}–${to} of ${total.toLocaleString()}` : "Showing 0 of 0"}</span>{sizer}{pages > 1 && <><button type="button" className="btn outline sm" disabled={page <= 1} onClick={() => setPage(page - 1)}><Icons.ChevronLeft size={14} /> Previous</button><span className="page-num">{data.page}</span><button type="button" className="btn outline sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next <Icons.ChevronRight size={14} /></button></>}</div>;
}
