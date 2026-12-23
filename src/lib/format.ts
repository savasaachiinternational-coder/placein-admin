export function money(value?: number | null, currency?: string) {
  if (value === undefined || value === null) return "Hidden";
  const code = currency === "MYR" ? "RM" : currency || "";
  return `${code} ${Number(value).toLocaleString()}`.trim();
}

export function when(value?: string | null) {
  return value ? new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
}

export function day(value?: string | null) {
  return value ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
}

export function pretty(status?: string | null) {
  if (!status) return "—";
  return status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function tone(status?: string) {
  const value = (status || "").toUpperCase();
  if (["LIVE", "ACTIVE", "PAID", "VERIFIED", "CONFIRMED", "ANSWERED", "OPERATIONAL", "APPROVED", "PASS", "READY", "PUBLISHED", "AVAILABLE", "RESPONDED", "MATCHED"].includes(value)) return "green";
  if (["SOLD", "ACKNOWLEDGED"].includes(value)) return "blue";
  if (["LET", "TRIAL", "PROCESSING"].includes(value)) return "purple";
  if (["OVERDUE", "FAILED", "REJECTED", "TAKEN_DOWN", "HIGH", "URGENT", "NO_SHOW", "DEACTIVATED", "CANCELLED", "PAST_DUE"].includes(value)) return "red";
  if (["UNDER_OFFER", "PENDING", "PENDING_REVIEW", "AWAITING", "AWAITING_CUSTOMER", "CHANGES_REQUESTED", "RESCHEDULE_PROPOSED", "DRAFT", "PARTIALLY_PAID", "INVESTIGATING", "DEGRADED", "SUBMITTED", "UNANSWERED"].includes(value)) return "amber";
  return "slate";
}

export function initials(name?: string) {
  const parts = (name || "?").trim().split(/\s+/);
  return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase() || "?";
}

export function hue(name?: string) {
  const text = name || "";
  return `c${text.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0) % 6}`;
}

export function clock(seconds?: number | null) {
  if (seconds == null || Number.isNaN(Number(seconds))) return "—";
  const total = Math.max(0, Math.round(Number(seconds)));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  if (minutes >= 60) return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  return minutes ? `${minutes}m ${rest}s` : `${rest}s`;
}
