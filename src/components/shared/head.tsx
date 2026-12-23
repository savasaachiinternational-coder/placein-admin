"use client";

import { Page } from "@/components/ui";
import { usePageTitle } from "@/hooks/use-page-title";

export function Head({ code, title, sub, children, crumb }: { code?: string; title: string; sub?: string; children?: React.ReactNode; crumb?: React.ReactNode }) {
  usePageTitle(`${title} · PlaceIn`);
  return <Page code={code} title={title} sub={sub} actions={children} crumb={crumb} />;
}
