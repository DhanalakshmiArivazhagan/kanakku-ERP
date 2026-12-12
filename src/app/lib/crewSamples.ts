import type { Crew, PayrollStore } from "./payroll";

export const SAMPLE_CREW_NAMES = [
  "Arumugam", "Balan", "Selvam", "Murugan", "Kumar",
  "Ravi", "Suresh", "Mani", "Rajan", "Saravanan",
  "Senthil", "Velmurugan", "Kannan", "Muthu", "Sakthivel",
  "Prakash", "Joseph", "Antony", "Ramesh", "Arun",
] as const;

export function withSampleBankDetails(store: PayrollStore, includeSampleNameMatches = false): PayrollStore {
  let changed = false;
  const crew = store.crew.map(member => {
    const index = SAMPLE_CREW_NAMES.findIndex(name => name.toLocaleLowerCase() === member.name.normalize("NFKC").trim().toLocaleLowerCase());
    const sampleRole = member.role === "Skipper · Demo" || member.role === "Fisherman · Demo";
    // The explicit UI action may include old name-only samples with legacy roles.
    if (index < 0 || (!sampleRole && !includeSampleNameMatches) || [member.bank, member.last4, member.ifsc, member.upi].some(value => value?.trim()) || (member.holder && member.holder.trim().toLocaleLowerCase() !== member.name.trim().toLocaleLowerCase())) return member;
    changed = true;
    return {
      ...member,
      holder: member.name,
      bank: "KANAKU Demo Bank (Sandbox)",
      last4: String(4201 + index),
      ifsc: "DEMO0000001",
      upi: `${SAMPLE_CREW_NAMES[index].toLowerCase()}@kanaku.invalid`,
      verified: true, // Sandbox preview only, not bank/provider verification.
    };
  });
  return changed ? { ...store, crew } : store;
}

export function withSampleCrewNames(store: PayrollStore): PayrollStore {
  const existing = new Set(store.crew.map(member => member.name.normalize("NFKC").trim().toLocaleLowerCase()));
  const additions: Crew[] = ((store.sampleCrewVersion ?? 0) >= 1 ? [] : SAMPLE_CREW_NAMES.filter(name => !existing.has(name.toLocaleLowerCase()))).map(name => ({
    id: crypto.randomUUID(),
    name,
    role: name === "Arumugam" ? "Skipper · Demo" : "Fisherman · Demo",
    holder: name,
    bank: "", last4: "", ifsc: "", upi: "", verified: false,
  }));
  const next = withSampleBankDetails(additions.length ? { ...store, crew: [...store.crew, ...additions] } : store);
  if (next === store && (store.sampleCrewVersion ?? 0) >= 2) return store;
  return { ...next, sampleCrewVersion: 2 };
}
