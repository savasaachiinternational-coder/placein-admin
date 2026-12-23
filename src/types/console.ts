import type { View } from "@/config/routes";

export type QueryState = { loading: boolean; error: string; data: any };

export type Go = (view: View, id?: string) => void;

export type Notify = (message: string, undo?: () => Promise<void>) => void;
