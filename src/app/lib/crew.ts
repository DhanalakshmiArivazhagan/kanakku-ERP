import { getSession } from "./db";
import { emptyStore, logAction, type Crew, type PayrollStore } from "./payroll";
import { withSampleCrewNames } from "./crewSamples";

export function crewStorageKey(vesselId: string): string {
  return `kanaku_payroll_v2:${getSession()?.user_id ?? "local"}:${vesselId}`;
}
export function readCrewStore(vesselId: string): PayrollStore {
  const raw = localStorage.getItem(crewStorageKey(vesselId));
  const value = raw ? JSON.parse(raw) : emptyStore();
  if (!Array.isArray(value?.crew) || !Array.isArray(value?.salaries) || !Array.isArray(value?.transfers) || !Array.isArray(value?.audit)) throw new Error("Crew records could not be read. Do not clear your stored data.");
  const userId = getSession()?.user_id;
  if (!userId || userId === "demo" || userId === "demo-phone-6383479548") {
    const seeded = withSampleCrewNames(value);
    if (seeded !== value) {
      const added = seeded.crew.length - value.crew.length;
      const bankProfiles = seeded.crew.filter(member => member.bank && !value.crew.find((original: Crew) => original.id === member.id)?.bank).length;
      const next = logAction(seeded, `Prepared sample crew: ${added} fictional names and ${bankProfiles} fictional sandbox bank profiles added. Demo verification only. No salaries or payments were created.`);
      localStorage.setItem(crewStorageKey(vesselId), JSON.stringify(next));
      return next;
    }
  }
  return value;
}
export function addSavedCrew(vesselId: string, name: string, role: string): Crew {
  const store = readCrewStore(vesselId);
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Enter the new crew member's name.");
  if (store.crew.some(item => item.name.trim().toLocaleLowerCase() === trimmed.toLocaleLowerCase())) throw new Error("This crew member is already in your saved list.");
  const crew: Crew = { id: crypto.randomUUID(), name: trimmed, role: role.trim() || "Fisherman", holder: trimmed, bank: "", last4: "", ifsc: "", upi: "", verified: false };
  const next = logAction({ ...store, crew: [...store.crew, crew] }, `Added ${trimmed} to the saved vessel crew list.`);
  localStorage.setItem(crewStorageKey(vesselId), JSON.stringify(next));
  return crew;
}
