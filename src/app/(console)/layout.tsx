import { Console } from "@/features/console/console-shell";

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  return <Console>{children}</Console>;
}
