export const ANNUAL_BOAT_PRICE = 15000;
export type Discount = { code: string; kind: "percent" | "fixed"; value: number; active?: boolean; expiresAt?: string; usageLimit?: number; referralOwner?: string };
export type SubscriptionReceipt = { id: string; vesselId: string; vesselName: string; createdAt: string; startsAt: string; expiresAt: string; subtotal: number; discount: number; total: number; code?: string; mode: "sandbox" };
export type SubscriptionStore = { referralCode: string; receipts: SubscriptionReceipt[] };
const offersKey = "kanaku_subscription_demo_offers_v1";
export const normalizeCode = (code: string) => code.trim().toUpperCase();
export const money = (value: number) => `₹${value.toLocaleString("en-IN")}`;
export function discountAmount(offer?: Discount): number {
  if (!offer) return 0;
  return Math.min(ANNUAL_BOAT_PRICE, Math.max(0, Math.round(offer.kind === "percent" ? ANNUAL_BOAT_PRICE * offer.value / 100 : offer.value)));
}
export function readOffers(): Discount[] {
  const raw = localStorage.getItem(offersKey);
  if (!raw) return [{ code: "KANAKU10", kind: "percent", value: 10 }];
  const offers = JSON.parse(raw);
  if (!Array.isArray(offers)) throw new Error("Saved coupons could not be read.");
  return offers;
}
export function saveOffer(offer: Discount): void {
  const code = normalizeCode(offer.code);
  if (!/^[A-Z0-9-]{4,32}$/.test(code)) throw new Error("Use 4–32 letters, numbers or hyphens for the code.");
  if (!Number.isFinite(offer.value) || offer.value <= 0 || offer.value > (offer.kind === "percent" ? 100 : ANNUAL_BOAT_PRICE)) throw new Error("Enter a valid discount within the plan price.");
  if (offer.expiresAt && (!Number.isFinite(new Date(offer.expiresAt).getTime()) || new Date(offer.expiresAt).getTime() <= Date.now())) throw new Error("Choose a future expiry date.");
  if (offer.usageLimit !== undefined && (!Number.isInteger(offer.usageLimit) || offer.usageLimit < 1)) throw new Error("Usage limit must be a positive whole number.");
  const offers = readOffers();
  if (offers.some(item => item.code === code)) throw new Error("That code already exists. Choose another code.");
  localStorage.setItem(offersKey, JSON.stringify([...offers, { ...offer, code }]));
}
export function findOffer(code: string, ownerId: string): Discount {
  const offer = readOffers().find(item => item.code === normalizeCode(code));
  if (!offer) throw new Error("Code not found in this demo browser.");
  if (offer.active === false) throw new Error("This coupon has been paused.");
  if (offer.expiresAt && new Date(offer.expiresAt).getTime() <= Date.now()) throw new Error("This coupon has expired.");
  if (offer.usageLimit !== undefined) {
    let used = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith("kanaku_subscription_v1:")) continue;
      const saved = JSON.parse(localStorage.getItem(key) ?? "null");
      if (!Array.isArray(saved?.receipts)) throw new Error("Could not verify coupon usage against saved history.");
      used += saved.receipts.filter((item: SubscriptionReceipt) => item.code === offer.code).length;
    }
    if (used >= offer.usageLimit) throw new Error("This coupon has reached its usage limit.");
  }
  if (offer.referralOwner === ownerId) throw new Error("Your referral code is for another customer; you cannot use it yourself.");
  return offer;
}
const storeKey = (ownerId: string) => `kanaku_subscription_v1:${ownerId}`;
export function readSubscription(ownerId: string): SubscriptionStore {
  const raw = localStorage.getItem(storeKey(ownerId));
  if (raw) {
    const value = JSON.parse(raw);
    if (!value?.referralCode || !Array.isArray(value.receipts)) throw new Error("Subscription records could not be read.");
    return value;
  }
  const code = `KNK-${crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
  saveOffer({ code, kind: "percent", value: 10, referralOwner: ownerId });
  const value = { referralCode: code, receipts: [] };
  localStorage.setItem(storeKey(ownerId), JSON.stringify(value));
  return value;
}
export function confirmSandboxSubscription(ownerId: string, vessel: { id: string; displayName: string }, coupon?: string, now = new Date()): SubscriptionStore {
  const store = readSubscription(ownerId);
  // Validate again at confirmation rather than trusting a previously shown total.
  const offer = coupon ? findOffer(coupon, ownerId) : undefined;
  if (store.receipts.some(item => item.vesselId === vessel.id && new Date(item.expiresAt).getTime() > now.getTime())) throw new Error("This boat already has an active demo year.");
  const expires = new Date(now);
  const month = expires.getMonth();
  expires.setFullYear(expires.getFullYear() + 1);
  if (expires.getMonth() !== month) expires.setDate(0);
  const discount = discountAmount(offer);
  const receipt: SubscriptionReceipt = { id: `DEMO-${crypto.randomUUID()}`, vesselId: vessel.id, vesselName: vessel.displayName, createdAt: now.toISOString(), startsAt: now.toISOString(), expiresAt: expires.toISOString(), subtotal: ANNUAL_BOAT_PRICE, discount, total: ANNUAL_BOAT_PRICE - discount, code: offer?.code, mode: "sandbox" };
  const next = { ...store, receipts: [...store.receipts, receipt] };
  localStorage.setItem(storeKey(ownerId), JSON.stringify(next));
  return next;
}
