"use client";

import { Metric } from "@/components/ui";

export function Stat(props: { icon: string; title: string; value: React.ReactNode; note?: string; tone?: string; onClick?: () => void }) {
  return <Metric {...props} />;
}
