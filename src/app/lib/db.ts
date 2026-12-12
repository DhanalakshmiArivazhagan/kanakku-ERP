import { supabase } from "./supabase";
import type { Vessel, Trip, EquipmentPurchase } from "../components/types";

// ── Session helpers ──────────────────────────────────────────────────────────

export function getSession() {
  const raw = localStorage.getItem("kanaku_session");
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

export function saveSession(session: { access_token: string; refresh_token: string; user_id: string }) {
  localStorage.setItem("kanaku_session", JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem("kanaku_session");
}

// ── Auth ─────────────────────────────────────────────────────────────────────

export async function sendOTP(phone: string): Promise<{ error: string | null }> {
  const formatted = "+91" + phone.replace(/\D/g, "").slice(-10);
  const { error } = await supabase.auth.signInWithOtp({ phone: formatted });
  return { error: error?.message ?? null };
}

export async function verifyOTP(
  phone: string,
  token: string
): Promise<{ userId: string | null; error: string | null }> {
  const formatted = "+91" + phone.replace(/\D/g, "").slice(-10);
  const { data, error } = await supabase.auth.verifyOtp({
    phone: formatted,
    token,
    type: "sms",
  });
  if (error || !data.session) return { userId: null, error: error?.message ?? "Verification failed" };
  saveSession({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
    user_id: data.user?.id ?? "",
  });
  return { userId: data.user?.id ?? null, error: null };
}

export async function restoreSession(): Promise<boolean> {
  const stored = getSession();
  if (!stored?.refresh_token) return false;
  const { data, error } = await supabase.auth.setSession({
    access_token: stored.access_token,
    refresh_token: stored.refresh_token,
  });
  if (error || !data.session) { clearSession(); return false; }
  saveSession({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
    user_id: data.user?.id ?? "",
  });
  return true;
}

export async function signOut() {
  await supabase.auth.signOut();
  clearSession();
}

// ── Vessels ──────────────────────────────────────────────────────────────────

export async function loadVessels(): Promise<Vessel[]> {
  const { data, error } = await supabase
    .from("vessels")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) return [];
  return (data ?? []).map((row: Record<string, unknown>) => row.data as Vessel);
}

export async function saveVessel(vessel: Vessel): Promise<{ error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not logged in" };
  const { error } = await supabase.from("vessels").insert({
    id: vessel.id,
    user_id: user.id,
    data: vessel,
  });
  return { error: error?.message ?? null };
}

export async function updateVessel(vessel: Vessel): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from("vessels")
    .update({ data: vessel })
    .eq("id", vessel.id);
  return { error: error?.message ?? null };
}

// ── Trips ────────────────────────────────────────────────────────────────────

export async function loadTrips(vesselId: string): Promise<Trip[]> {
  const { data, error } = await supabase
    .from("trips")
    .select("*")
    .eq("vessel_id", vesselId)
    .order("created_at", { ascending: true });
  if (error) return [];
  return (data ?? []).map((row: Record<string, unknown>) => row.data as Trip);
}

export async function saveTrip(trip: Trip): Promise<{ error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not logged in" };
  const { error } = await supabase.from("trips").insert({
    id: trip.id,
    user_id: user.id,
    vessel_id: trip.vesselId,
    data: trip,
  });
  return { error: error?.message ?? null };
}

export async function updateTrip(trip: Trip): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from("trips")
    .update({ data: trip })
    .eq("id", trip.id);
  return { error: error?.message ?? null };
}

export async function deleteTrip(tripId: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from("trips").delete().eq("id", tripId);
  return { error: error?.message ?? null };
}

// ── Equipment ────────────────────────────────────────────────────────────────

export async function loadEquipment(vesselId: string): Promise<EquipmentPurchase[]> {
  const { data, error } = await supabase
    .from("equipment_purchases")
    .select("*")
    .eq("vessel_id", vesselId)
    .order("created_at", { ascending: true });
  if (error) return [];
  return (data ?? []).map((row: Record<string, unknown>) => row.data as EquipmentPurchase);
}

export async function saveEquipment(
  item: EquipmentPurchase,
  vesselId: string
): Promise<{ error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not logged in" };
  const { error } = await supabase.from("equipment_purchases").insert({
    id: item.id,
    user_id: user.id,
    vessel_id: vesselId,
    data: item,
  });
  return { error: error?.message ?? null };
}

export async function deleteEquipment(itemId: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from("equipment_purchases").delete().eq("id", itemId);
  return { error: error?.message ?? null };
}

export async function syncEquipment(
  items: EquipmentPurchase[],
  vesselId: string
): Promise<{ error: string | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not logged in" };
  await supabase.from("equipment_purchases").delete().eq("vessel_id", vesselId);
  if (items.length === 0) return { error: null };
  const rows = items.map(item => ({
    id: item.id,
    user_id: user.id,
    vessel_id: vesselId,
    data: item,
  }));
  const { error } = await supabase.from("equipment_purchases").insert(rows);
  return { error: error?.message ?? null };
}
