import { readOffers, saveOffer, type Discount, type SubscriptionReceipt } from "./subscription";
export type AdminRole = "owner" | "developer";
// Demo routing only; real staff identity and roles must be verified server-side.
export function demoStaffRole(email: string): AdminRole | null {
  switch (email.trim().toLowerCase()) {
    case "admin@kanaku.com": return "owner";
    case "developer@kanaku.com": return "developer";
    default: return null;
  }
}
export type AuditEntry = { id: string; at: string; role: AdminRole; action: string; detail: string };
export type BoatRecord = { id: string; account: string; name: string; registration: string; category: string; trips: number; workspaceKey?: string };
const auditKey = "kanaku_admin_audit_v1";
export function auditEntries(): AuditEntry[] {
  const value = JSON.parse(localStorage.getItem(auditKey) ?? "[]");
  if (!Array.isArray(value)) throw new Error("Audit history could not be read.");
  return value;
}
export function recordAudit(role: AdminRole, action: string, detail: string) {
  const next = [...auditEntries(), { id: crypto.randomUUID(), at: new Date().toISOString(), role, action, detail }];
  localStorage.setItem(auditKey, JSON.stringify(next));
}
export function assertOwner(role: AdminRole) { if (role !== "owner") throw new Error("This sandbox action is available only in the owner view."); }
const developerGrantKey = "kanaku_demo_developer_coupon_grant_v1";
export function developerGrantExpiry(): number | null {
  try {
    const expiry = JSON.parse(localStorage.getItem(developerGrantKey) ?? "null");
    return typeof expiry === "number" && Number.isFinite(expiry) ? expiry : null;
  } catch { return null; }
}
export function canManageCoupons(role: AdminRole | null, now = Date.now()): boolean {
  return role === "owner" || (role === "developer" && (developerGrantExpiry() ?? 0) > now);
}
export function setDeveloperCouponAccess(role: AdminRole, minutes: number | null) {
  assertOwner(role);
  if (minutes !== null && (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440)) {
    throw new Error("Choose a duration between 1 and 1,440 minutes (24 hours).");
  }
  auditEntries();
  const expiry = minutes === null ? null : Date.now() + minutes * 60_000;
  recordAudit(role, expiry ? "Developer editing enabled" : "Developer editing revoked",
    expiry ? `developer@kanaku.com · coupon creation and status changes only · expires ${new Date(expiry).toISOString()}` : "developer@kanaku.com · coupon editing revoked immediately");
  if (expiry === null) localStorage.removeItem(developerGrantKey);
  else localStorage.setItem(developerGrantKey, JSON.stringify(expiry));
}
function assertCouponAccess(role: AdminRole) {
  if (!canManageCoupons(role)) throw new Error("Developer coupon editing is not enabled or has expired. Ask the admin to grant access.");
}
export function createAdminCoupon(role: AdminRole, offer: Discount) {
  assertCouponAccess(role);
  auditEntries();
  saveOffer(offer);
  recordAudit(role, "Coupon created", `${offer.code.toUpperCase()} · ${offer.value}${offer.kind === "percent" ? "%" : " INR"}`);
}
export function changeCouponStatus(role: AdminRole, code: string, active: boolean) {
  assertCouponAccess(role);
  const offers = readOffers();
  if (!offers.some(item => item.code === code)) throw new Error("Coupon no longer exists.");
  localStorage.setItem("kanaku_subscription_demo_offers_v1", JSON.stringify(offers.map(item => item.code === code ? { ...item, active } : item)));
  recordAudit(role, active ? "Coupon enabled" : "Coupon paused", code);
}
export function adminSnapshot() {
  const boats = new Map<string, BoatRecord>();
  const receipts: (SubscriptionReceipt & { account: string })[] = [];
  let unreadable = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)!;
    if (key.startsWith("kanaku_workspace_v1:")) {
      try {
        const workspace = JSON.parse(localStorage.getItem(key)!);
        if (!workspace?.vessel?.id || !Array.isArray(workspace.trips)) { unreadable++; continue; }
        const v = workspace.vessel;
        const account = key.slice("kanaku_workspace_v1:".length).split(":")[0];
        const composite = `${account}:${v.id}`;
        const existing = boats.get(composite);
        if (!existing || existing.trips < workspace.trips.length) boats.set(composite, { id: v.id, account, name: v.displayName || v.name, registration: v.regNumber, category: v.category, trips: workspace.trips.length, workspaceKey: key });
      } catch { unreadable++; }
    }
    if (key.startsWith("kanaku_subscription_v1:")) {
      try {
        const value = JSON.parse(localStorage.getItem(key)!);
        if (!Array.isArray(value?.receipts)) { unreadable++; continue; }
        for (const receipt of value.receipts) receipts.push({ ...receipt, account: key.slice("kanaku_subscription_v1:".length) });
      } catch { unreadable++; }
    }
  }
  return { boats: [...boats.values()], receipts, offers: readOffers(), audit: auditEntries(), unreadable };
}
