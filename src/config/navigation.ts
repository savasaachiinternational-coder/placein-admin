export const agencyNav = [
  { label: "Dashboard", view: "dashboard", icon: "LayoutDashboard" },
  { label: "My agency", view: "agency", icon: "Building2", lead: true },
  { label: "Properties", view: "properties", icon: "House" },
  { label: "Reels", view: "reels", icon: "Clapperboard" },
  { label: "Projects", view: "projects", icon: "BriefcaseBusiness" },
  { label: "Enquiries", view: "enquiries", icon: "MessageSquareText" },
  { label: "Appointments", view: "appointments", icon: "CalendarDays" },
  { label: "Offers", view: "offers", icon: "CircleDollarSign" },
  { label: "Outcomes", view: "outcomes", icon: "Flag" },
  { label: "Insights", view: "insights", icon: "ChartNoAxesCombined" },
  { label: "Audience", view: "audience", icon: "Users" },
  { label: "Team", view: "team", icon: "UserRoundCog" },
  { label: "Support", view: "tickets", icon: "LifeBuoy" },
  { label: "Approvals", view: "approvals", icon: "BadgeCheck" },
  { label: "Settings", view: "settings", icon: "Settings" },
] as const;

// Screens that only make sense once an agent belongs to an agency.
export const agencyOnlyViews: string[] = ["team", "approvals", "settings"];

export const officeNav = [
  { label: "Dashboard", view: "dashboard", icon: "LayoutDashboard" },
  { label: "Agencies", view: "agencies", icon: "Building2", section: "AGENCIES" },
  { label: "Agents", view: "agents", icon: "Users" },
  { label: "Properties", view: "properties", icon: "House" },
  { label: "Reported outcomes", view: "outcomes", icon: "ChartNoAxesCombined" },
  { label: "Media", view: "reels", icon: "Image" },
  { label: "Moderation", view: "approvals", icon: "ShieldCheck" },
  { label: "Users", view: "users", icon: "UsersRound", section: "FREE USERS" },
  { label: "Buyer activity", view: "offers", icon: "Activity" },
  { label: "Connections", view: "enquiries", icon: "Share2" },
  { label: "Appointments", view: "appointments", icon: "CalendarDays" },
  { label: "App analytics", view: "analytics", icon: "ChartNoAxesCombined" },
  { label: "Countries", view: "countries", icon: "Globe2" },
  { label: "Subscriptions", view: "subscriptions", icon: "CreditCard", section: "OPERATIONS" },
  { label: "Payments", view: "invoices", icon: "Coins" },
  { label: "Support", view: "tickets", icon: "LifeBuoy" },
  { label: "Staff & access", view: "staff", icon: "UserCog" },
  { label: "Settings", view: "settings", icon: "Settings" },
  { label: "Notifications", view: "notifications", icon: "Bell" },
  { label: "Platform health", view: "health", icon: "HeartPulse" },
] as const;

const maintenanceViews = ["dashboard", "tickets", "health"];
const superAdminViews = ["staff", "audit"];

/** Which head-office screens a staff role can open. The API enforces the same rules. */
export function staffMayView(role: string, view: string, financeAccess: boolean) {
  if (role === "SUPER_ADMIN") return true;
  if (role === "MAINTENANCE") return maintenanceViews.includes(view);
  return !superAdminViews.includes(view) && (view !== "invoices" || financeAccess);
}

export function screenLabel(staff: boolean, agency: string, office: string) {
  return staff ? `${office} / 24` : `${agency} / 22`;
}
