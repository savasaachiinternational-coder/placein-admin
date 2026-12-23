"use client";

import { Icons } from "./icons";

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const Comp = (Icons as Record<string, React.ElementType>)[name] || Icons.Circle;
  return <Comp size={size} />;
}
