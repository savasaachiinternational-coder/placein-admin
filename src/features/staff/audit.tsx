"use client";

import type { Session } from "@/lib/api";
import type { Notify } from "@/types/console";
import { Staff } from "./staff";

export function Audit(props: { notify: Notify; session: Session }) { return <Staff {...props} />; }
