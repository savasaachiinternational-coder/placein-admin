"use client";

export function Thumb({ url }: { url?: string | null }) {
  return <div className="thumb" style={{ backgroundImage: url ? `url(${url})` : undefined }} />;
}
