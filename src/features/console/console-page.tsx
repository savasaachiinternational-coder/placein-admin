"use client";

import { useContext } from "react";
import type { View } from "@/config/routes";
import { ConsoleContext } from "./console-context";
import { Screen } from "./screen";

export function ConsolePage({ view, id }: { view: View; id: string }) {
  const context = useContext(ConsoleContext);
  if (!context) return null;
  return <Screen {...context} view={view} id={id} />;
}
