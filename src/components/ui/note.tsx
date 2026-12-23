"use client";

import { Icons } from "./icons";

export function Note({ children }: { children: React.ReactNode }) {
  return <div className="note"><Icons.Info size={16} /><span>{children}</span></div>;
}
