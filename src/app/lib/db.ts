import {
  apiRequest,
  clearStoredSession,
  getStoredSession,
  saveStoredSession,
  type StoredSession,
} from "./apiClient";
import type { Vessel, Trip, EquipmentPurchase } from "../components/types";

export const isBackendEnabled = true;

// ── Session helpers ──────────────────────────────────────────────────────────

export function getSession(): StoredSession | null {
  return getStoredSession();
}

export function saveSession(session: StoredSession) {
  saveStoredSession(session);
}

export function clearSession() {
  clearStoredSession();
}

// ── Auth ─────────────────────────────────────────────────────────────────────

export async function sendEmailOTP(
  email: string,
  expectedRole: PortalUserType,
  realm: "user" | "staff" = "user",
  purpose: "login" | "register" | "reset" = "login"
): Promise<{ error: string | null; devOtp?: string | null }> {
  try {
    const data = await apiRequest<{
      sent: boolean;
      devOtp?: string | null;
    }>("/auth/otp/send", {
      method: "POST",
      body: JSON.stringify({ email, realm, purpose, expectedRole }),
    });
    return { error: null, devOtp: data.devOtp ?? null };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to send verification code" };
  }
}

export async function verifyEmailOTP(
  email: string,
  token: string,
  expectedRole: PortalUserType,
  realm: "user" | "staff" = "user",
  accountType?: "OWNER" | "CUSTOMER",
  locale?: string
): Promise<{ userId: string | null; roles?: string[]; error: string | null }> {
  try {
    const data = await apiRequest<{
      accessToken: string;
      refreshToken: string;
      user: {
        id: string;
        realm: string;
        ownerUserId: string | null;
        displayName: string | null;
        phone: string | null;
        email: string | null;
        roles: string[];
        permissions: string[];
      };
    }>("/auth/otp/verify", {
      method: "POST",
      body: JSON.stringify({
        email,
        otp: token,
        realm,
        expectedRole,
        accountType,
        locale,
      }),
    });
    saveSession({
      access_token: data.accessToken,
      refresh_token: data.refreshToken,
      user_id: data.user.id,
      realm: data.user.realm,
      owner_user_id: data.user.ownerUserId,
      display_name: data.user.displayName,
      phone: data.user.phone,
      email: data.user.email,
      roles: data.user.roles,
      permissions: data.user.permissions,
    });
    return { userId: data.user.id, roles: data.user.roles, error: null };
  } catch (err) {
    return { userId: null, error: err instanceof Error ? err.message : "Verification failed" };
  }
}

export async function sendOTP(
  phone: string,
  realm: "user" | "staff" = "user",
  purpose: "login" | "register" | "reset" = "login"
): Promise<{ error: string | null; devOtp?: string | null }> {
  try {
    const data = await apiRequest<{
      sent: boolean;
      devOtp?: string | null;
    }>("/auth/otp/send", {
      method: "POST",
      body: JSON.stringify({ phone, realm, purpose }),
    });
    return { error: null, devOtp: data.devOtp ?? null };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to send OTP" };
  }
}

export type PortalUserType =
  | "CUSTOMER"
  | "EMPLOYEE"
  | "STAFF_ADMIN"
  | "OWNER"
  | "SUPER_ADMIN"
  | "DEVELOPER";

export function portalRouteForRoles(roles?: string[]): string {
  const r = roles ?? [];
  if (r.includes("SUPER_ADMIN")) return "/super-admin";
  if (r.includes("DEVELOPER")) return "/developer";
  if (r.includes("ADMIN") || r.includes("STAFF")) return "/staff";
  if (r.includes("EMPLOYEE")) return "/employee";
  if (r.includes("CUSTOMER")) return "/customer";
  if (r.includes("OWNER")) return "/owner";
  return "/";
}

export async function verifyOTP(
  phone: string,
  token: string,
  realm: "user" | "staff" = "user",
  displayName?: string,
  expectedRole?: string,
  accountType?: "OWNER" | "CUSTOMER"
): Promise<{ userId: string | null; roles?: string[]; error: string | null }> {
  try {
    const data = await apiRequest<{
      accessToken: string;
      refreshToken: string;
      user: {
        id: string;
        realm: string;
        ownerUserId: string | null;
        displayName: string | null;
        phone: string | null;
        email: string | null;
        roles: string[];
        permissions: string[];
      };
    }>("/auth/otp/verify", {
      method: "POST",
      body: JSON.stringify({
        phone,
        otp: token,
        realm,
        displayName,
        expectedRole,
        accountType,
      }),
    });
    saveSession({
      access_token: data.accessToken,
      refresh_token: data.refreshToken,
      user_id: data.user.id,
      realm: data.user.realm,
      owner_user_id: data.user.ownerUserId,
      display_name: data.user.displayName,
      phone: data.user.phone,
      email: data.user.email,
      roles: data.user.roles,
      permissions: data.user.permissions,
    });
    return { userId: data.user.id, roles: data.user.roles, error: null };
  } catch (err) {
    return { userId: null, error: err instanceof Error ? err.message : "Verification failed" };
  }
}

export async function ownerPasswordLogin(
  identifier: string,
  password: string,
  expectedRole: "OWNER" | "CUSTOMER" = "OWNER"
): Promise<{ session: StoredSession | null; error: string | null }> {
  try {
    const data = await apiRequest<{
      accessToken: string;
      refreshToken: string;
      user: {
        id: string;
        realm: string;
        ownerUserId: string | null;
        displayName: string | null;
        phone: string | null;
        email: string | null;
        roles: string[];
        permissions: string[];
      };
    }>("/auth/owner/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password, expectedRole }),
    });
    const session: StoredSession = {
      access_token: data.accessToken,
      refresh_token: data.refreshToken,
      user_id: data.user.id,
      realm: data.user.realm,
      owner_user_id: data.user.ownerUserId,
      display_name: data.user.displayName,
      phone: data.user.phone,
      email: data.user.email,
      roles: data.user.roles,
      permissions: data.user.permissions,
    };
    saveSession(session);
    return { session, error: null };
  } catch (err) {
    return { session: null, error: err instanceof Error ? err.message : "Login failed" };
  }
}

export async function staffLogin(
  email: string,
  password: string,
  expectedRole?: string
): Promise<{ session: StoredSession | null; error: string | null }> {
  try {
    const data = await apiRequest<{
      accessToken: string;
      refreshToken: string;
      user: {
        id: string;
        realm: string;
        ownerUserId: string | null;
        displayName: string | null;
        phone: string | null;
        email: string | null;
        roles: string[];
        permissions: string[];
      };
    }>("/auth/staff/login", {
      method: "POST",
      body: JSON.stringify({ email, password, expectedRole }),
    });
    const session: StoredSession = {
      access_token: data.accessToken,
      refresh_token: data.refreshToken,
      user_id: data.user.id,
      realm: data.user.realm,
      owner_user_id: data.user.ownerUserId,
      display_name: data.user.displayName,
      phone: data.user.phone,
      email: data.user.email,
      roles: data.user.roles,
      permissions: data.user.permissions,
    };
    saveSession(session);
    return { session, error: null };
  } catch (err) {
    return { session: null, error: err instanceof Error ? err.message : "Staff login failed" };
  }
}

export async function restoreSession(): Promise<boolean> {
  const stored = getSession();
  if (!stored?.access_token && !stored?.refresh_token) return false;
  try {
    const profile = await apiRequest<{
      id: string;
      realm: string;
      ownerUserId: string | null;
      displayName: string | null;
      phone: string | null;
      email: string | null;
      roles: string[];
      permissions: string[];
    }>("/auth/me");
    saveSession({
      ...stored,
      user_id: profile.id,
      realm: profile.realm,
      owner_user_id: profile.ownerUserId,
      display_name: profile.displayName,
      phone: profile.phone,
      email: profile.email,
      roles: profile.roles,
      permissions: profile.permissions,
    });
    return true;
  } catch {
    return false;
  }
}

export async function signOut() {
  const session = getSession();
  try {
    if (session?.access_token) {
      await apiRequest("/auth/logout", {
        method: "POST",
        body: JSON.stringify({ refreshToken: session.refresh_token }),
      });
    }
  } catch {
    // Always clear local session on signOut
  }
  clearSession();
}

// ── Vessels ──────────────────────────────────────────────────────────────────

export async function loadVessels(): Promise<Vessel[]> {
  try {
    return await apiRequest<Vessel[]>("/vessels");
  } catch {
    return [];
  }
}

export async function saveVessel(vessel: Vessel): Promise<{ error: string | null; saved?: Vessel }> {
  try {
    const saved = await apiRequest<Vessel>("/vessels", {
      method: "POST",
      body: JSON.stringify({
        name: vessel.name,
        displayName: vessel.displayName,
        category: vessel.category,
        regNumber: vessel.regNumber,
        legacyUuid: vessel.id,
      }),
    });
    return { error: null, saved };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to save vessel" };
  }
}

export async function updateVessel(vessel: Vessel): Promise<{ error: string | null }> {
  try {
    await apiRequest<Vessel>(`/vessels/${vessel.id}`, {
      method: "PUT",
      body: JSON.stringify({
        name: vessel.name,
        displayName: vessel.displayName,
        category: vessel.category,
        regNumber: vessel.regNumber,
      }),
    });
    return { error: null };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update vessel" };
  }
}

// ── Trips ────────────────────────────────────────────────────────────────────

export async function loadTrips(vesselId: string): Promise<Trip[]> {
  try {
    return await apiRequest<Trip[]>(`/vessels/${vesselId}/trips`);
  } catch {
    return [];
  }
}

export async function saveTrip(trip: Trip): Promise<{ error: string | null; saved?: Trip }> {
  try {
    const saved = await apiRequest<Trip>(`/vessels/${trip.vesselId}/trips`, {
      method: "POST",
      body: JSON.stringify({
        legacyUuid: trip.id,
        tripNumber: String(trip.tripNumber),
        startDate: trip.startDate,
        endDate: trip.endDate,
        workers: trip.workers,
        crewMemberIds: (trip.crewMembers ?? [])
          .map(c => Number(c.id))
          .filter(n => Number.isFinite(n) && n > 0),
        dieselLitres: trip.dieselLitres,
        dieselPricePerLitre: trip.dieselPricePerLitre,
        kerosineCans: trip.kerosineCans,
        kerosinePricePerCan: trip.kerosinePricePerCan,
        petrolLitres: trip.petrolLitres,
        petrolPricePerLitre: trip.petrolPricePerLitre,
        iceBlocks: trip.iceBlocks,
        icePricePerBlock: trip.icePricePerBlock,
        rationTitle: trip.rationTitle,
        rationItems: trip.rationItems.map(r => ({ label: r.label, amount: r.amount })),
        manpowerAgentName: trip.manpowerAgentName,
        manpowerAgentFee: trip.manpowerAgentFee,
        fishSoldAmount: trip.fishSoldAmount,
        harbourCommissionPct: trip.harbourCommissionPct,
        harbourCommissionType: trip.harbourCommissionType ?? "fixed",
        commissionAmount: trip.commissionAmount,
        harbourPaid: trip.harbourPaid,
        travelExpenditure: trip.travelExpenditure,
        miscExpenses: trip.miscExpenses,
        ownerPct: trip.ownerPct,
        owners: trip.owners,
        vallamEngineShares: trip.vallam_engineShares,
        vallamVallamShares: trip.vallam_vallamShares,
        vallamOwnerExtraShares: trip.vallam_ownerExtraShares,
      }),
    });
    return { error: null, saved };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to save trip" };
  }
}

export async function updateTrip(trip: Trip): Promise<{ error: string | null }> {
  try {
    await apiRequest<Trip>(`/trips/${trip.id}`, {
      method: "PUT",
      body: JSON.stringify({
        tripNumber: String(trip.tripNumber),
        startDate: trip.startDate,
        endDate: trip.endDate,
        workers: trip.workers,
        dieselLitres: trip.dieselLitres,
        dieselPricePerLitre: trip.dieselPricePerLitre,
        kerosineCans: trip.kerosineCans,
        kerosinePricePerCan: trip.kerosinePricePerCan,
        petrolLitres: trip.petrolLitres,
        petrolPricePerLitre: trip.petrolPricePerLitre,
        iceBlocks: trip.iceBlocks,
        icePricePerBlock: trip.icePricePerBlock,
        rationTitle: trip.rationTitle,
        rationItems: trip.rationItems.map(r => ({ label: r.label, amount: r.amount })),
        manpowerAgentName: trip.manpowerAgentName,
        manpowerAgentFee: trip.manpowerAgentFee,
        fishSoldAmount: trip.fishSoldAmount,
        harbourCommissionPct: trip.harbourCommissionPct,
        harbourCommissionType: trip.harbourCommissionType ?? "fixed",
        commissionAmount: trip.commissionAmount,
        harbourPaid: trip.harbourPaid,
        travelExpenditure: trip.travelExpenditure,
        miscExpenses: trip.miscExpenses,
        ownerPct: trip.ownerPct,
        owners: trip.owners,
        vallamEngineShares: trip.vallam_engineShares,
        vallamVallamShares: trip.vallam_vallamShares,
        vallamOwnerExtraShares: trip.vallam_ownerExtraShares,
      }),
    });
    return { error: null };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update trip" };
  }
}

export async function deleteTrip(tripId: string): Promise<{ error: string | null }> {
  try {
    await apiRequest(`/trips/${tripId}`, { method: "DELETE" });
    return { error: null };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to delete trip" };
  }
}

// ── Equipment ────────────────────────────────────────────────────────────────

export async function loadEquipment(vesselId: string): Promise<EquipmentPurchase[]> {
  try {
    const rows = await apiRequest<{
      id: string;
      name: string;
      cost: number;
      purchaseDate: string;
      frequency: "once" | "monthly" | "yearly";
      category: string;
    }[]>(`/vessels/${vesselId}/equipment`);
    return rows.map(r => ({
      id: String(r.id),
      name: r.name,
      cost: Number(r.cost),
      date: r.purchaseDate,
      frequency: r.frequency,
      category: r.category,
    }));
  } catch {
    return [];
  }
}

export async function syncEquipment(
  vesselId: string,
  purchases: EquipmentPurchase[]
): Promise<{ error: string | null }> {
  try {
    for (const p of purchases) {
      await apiRequest(`/vessels/${vesselId}/equipment`, {
        method: "POST",
        body: JSON.stringify({
          legacyUuid: p.id,
          name: p.name,
          cost: p.cost,
          date: p.date,
          frequency: p.frequency,
          category: p.category,
        }),
      });
    }
    return { error: null };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to sync equipment" };
  }
}

// ── Legacy localStorage safe import ──────────────────────────────────────────

export async function importLegacyWorkspaces(
  idempotencyKey: string,
  vessels: Vessel[],
  tripsByVesselLegacyUuid: Record<string, Trip[]>
): Promise<{ error: string | null; vesselsImported?: number; tripsImported?: number }> {
  try {
    const mappedTrips: Record<string, unknown[]> = {};
    for (const [vid, trips] of Object.entries(tripsByVesselLegacyUuid)) {
      mappedTrips[vid] = trips.map(t => ({
        legacyUuid: t.id,
        tripNumber: String(t.tripNumber),
        startDate: t.startDate,
        endDate: t.endDate,
        workers: t.workers,
        dieselLitres: t.dieselLitres,
        dieselPricePerLitre: t.dieselPricePerLitre,
        kerosineCans: t.kerosineCans,
        kerosinePricePerCan: t.kerosinePricePerCan,
        petrolLitres: t.petrolLitres,
        petrolPricePerLitre: t.petrolPricePerLitre,
        iceBlocks: t.iceBlocks,
        icePricePerBlock: t.icePricePerBlock,
        rationTitle: t.rationTitle,
        rationItems: t.rationItems.map(r => ({ label: r.label, amount: r.amount })),
        manpowerAgentName: t.manpowerAgentName,
        manpowerAgentFee: t.manpowerAgentFee,
        fishSoldAmount: t.fishSoldAmount,
        harbourCommissionPct: t.harbourCommissionPct,
        harbourCommissionType: t.harbourCommissionType ?? "fixed",
        commissionAmount: t.commissionAmount,
        harbourPaid: t.harbourPaid,
        travelExpenditure: t.travelExpenditure,
        miscExpenses: t.miscExpenses,
        ownerPct: t.ownerPct,
        owners: t.owners,
        vallamEngineShares: t.vallam_engineShares,
        vallamVallamShares: t.vallam_vallamShares,
        vallamOwnerExtraShares: t.vallam_ownerExtraShares,
      }));
    }
    const res = await apiRequest<{ vesselsImported: number; tripsImported: number }>("/import/legacy", {
      method: "POST",
      body: JSON.stringify({
        idempotencyKey,
        vessels: vessels.map(v => ({
          name: v.name,
          displayName: v.displayName,
          category: v.category,
          regNumber: v.regNumber,
          legacyUuid: v.id,
        })),
        tripsByVesselLegacyUuid: mappedTrips,
      }),
    });
    return { error: null, vesselsImported: res.vesselsImported, tripsImported: res.tripsImported };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Legacy import failed" };
  }
}

// ── Profile ──────────────────────────────────────────────────────────────────

export async function updateProfile(req: {
  displayName?: string;
  email?: string;
  locale?: string;
}): Promise<{ error: string | null }> {
  try {
    const updated = await apiRequest<{
      id: string;
      realm: string;
      ownerUserId: string | null;
      displayName: string | null;
      phone: string | null;
      email: string | null;
      roles: string[];
      permissions: string[];
    }>("/auth/me", { method: "PUT", body: JSON.stringify(req) });
    const cur = getSession();
    if (cur) {
      saveSession({
        ...cur,
        display_name: updated.displayName,
        email: updated.email,
      });
    }
    return { error: null };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update profile" };
  }
}

// ── Crew ─────────────────────────────────────────────────────────────────────

export interface BackendCrew {
  id: string;
  vesselId: string;
  name: string;
  role: string;
  phone?: string;
  bank?: string;
  last4?: string;
  maskedIfsc?: string;
  maskedUpi?: string;
  verified?: boolean;
}

export async function loadCrew(vesselId: string, q?: string): Promise<BackendCrew[]> {
  try {
    const query = q ? `?q=${encodeURIComponent(q)}` : "";
    return await apiRequest<BackendCrew[]>(`/vessels/${vesselId}/crew${query}`);
  } catch {
    return [];
  }
}

export async function createCrewMember(
  vesselId: string,
  payload: { name: string; role: string; phone?: string; bank?: string; last4?: string; ifsc?: string; upi?: string }
): Promise<{ data?: BackendCrew; error: string | null }> {
  try {
    const data = await apiRequest<BackendCrew>(`/vessels/${vesselId}/crew`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return { data, error: null };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create crew member" };
  }
}

export async function deleteCrewMember(crewId: string): Promise<{ error: string | null }> {
  try {
    await apiRequest(`/crew/${crewId}`, { method: "DELETE" });
    return { error: null };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to delete crew member" };
  }
}

// ── Documents ────────────────────────────────────────────────────────────────

export interface BackendDocument {
  id: number;
  vesselId: number;
  docType: string;
  label: string;
  docNumber: string;
  expiryDate: string | null;
  notify30: boolean;
  notify15: boolean;
  notify7: boolean;
  notifyDay: boolean;
}

export async function loadDocuments(vesselId: string): Promise<BackendDocument[]> {
  try {
    return await apiRequest<BackendDocument[]>(`/vessels/${vesselId}/documents`);
  } catch {
    return [];
  }
}

export async function saveDocument(
  vesselId: string,
  payload: {
    docType: string;
    label: string;
    docNumber?: string;
    expiryDate?: string | null;
    notify30?: boolean;
    notify15?: boolean;
    notify7?: boolean;
    notifyDay?: boolean;
  }
): Promise<{ data?: BackendDocument; error: string | null }> {
  try {
    const data = await apiRequest<BackendDocument>(`/vessels/${vesselId}/documents`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return { data, error: null };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to save document" };
  }
}

// ── Subscriptions & Payments ─────────────────────────────────────────────────

export interface BackendSubscription {
  id: number;
  vesselId: number;
  vesselNameSnapshot: string;
  startsAt: string;
  expiresAt: string;
  status: string;
  subtotal: number;
  discount: number;
  total: number;
  code?: string | null;
  mode: string;
}

export async function loadSubscriptionAccount(): Promise<{
  referralCode: string;
  subscriptions: BackendSubscription[];
} | null> {
  try {
    return await apiRequest<{ referralCode: string; subscriptions: BackendSubscription[] }>("/subscriptions/account");
  } catch {
    return null;
  }
}

export async function validateSubscriptionCoupon(code: string, planCode = "ANNUAL_BOAT") {
  return apiRequest<{
    code: string;
    kind: string;
    value: number;
    subtotal: number;
    discount: number;
    total: number;
  }>("/subscriptions/coupons/validate", {
    method: "POST",
    body: JSON.stringify({ code, planCode }),
  });
}

export async function confirmSandboxSubscriptionApi(vesselId: string, couponCode?: string) {
  return apiRequest<BackendSubscription>("/subscriptions/sandbox-confirm", {
    method: "POST",
    body: JSON.stringify({ vesselId: Number(vesselId), couponCode: couponCode || null, planCode: "ANNUAL_BOAT" }),
  });
}

export async function loadPaymentHistory() {
  return apiRequest<
    Array<{
      id: string;
      providerPaymentId: string;
      amountPaise: number;
      refundedPaise: number;
      currency: string;
      status: string;
      method: string | null;
      createdAt: string;
    }>
  >("/subscriptions/payments");
}

// ── Reports & Notifications ──────────────────────────────────────────────────

export async function loadVesselSummaryReport(vesselId: string, from?: string, to?: string) {
  const qs = new URLSearchParams();
  if (from) qs.set("from", from);
  if (to) qs.set("to", to);
  const q = qs.toString() ? `?${qs.toString()}` : "";
  return apiRequest<Record<string, unknown>>(`/reports/vessels/${vesselId}/summary${q}`);
}

export async function loadMonthlyReport(vesselId: string, year?: number) {
  const q = year ? `?year=${year}` : "";
  return apiRequest<{ year: number; months: Array<Record<string, unknown>> }>(`/reports/vessels/${vesselId}/monthly${q}`);
}

export async function loadYearlyReport(vesselId: string) {
  return apiRequest<{ years: Array<Record<string, unknown>> }>(`/reports/vessels/${vesselId}/yearly`);
}

export async function loadNotifications(page = 0, size = 30) {
  return apiRequest<Array<{ id: number; title: string; body: string; readAt: string | null; createdAt: string }>>(
    `/notifications?page=${page}&size=${size}`
  );
}

export async function markNotificationRead(id: number) {
  return apiRequest(`/notifications/${id}/read`, { method: "POST" });
}
