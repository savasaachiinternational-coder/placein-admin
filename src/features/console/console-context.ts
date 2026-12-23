"use client";

import { createContext } from "react";
import { Screen } from "./screen";

export const ConsoleContext = createContext<React.ComponentProps<typeof Screen> | null>(null);
