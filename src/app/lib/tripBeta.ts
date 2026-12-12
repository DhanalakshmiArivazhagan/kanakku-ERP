import type { RationItem } from "../components/types";

export const BETA_DAILY_RATE = 500;
export const AUTOMATIC_BETA_ID = "kanaku-automatic-trip-beta";
export const isBetaLabel = (label: string) => /^(beta|betta)$/i.test(label.trim());

export function calculateTripBeta(days: number, workers: number): number {
  if (!Number.isInteger(days) || days < 0 || !Number.isInteger(workers) || workers < 0) return 0;
  return BETA_DAILY_RATE * days * workers;
}

export function withAutomaticTripBeta(items: RationItem[], days: number, workers: number): RationItem[] {
  return [
    ...items.filter(item => item.id !== AUTOMATIC_BETA_ID && !isBetaLabel(item.label)),
    { id: AUTOMATIC_BETA_ID, label: "BETA", amount: calculateTripBeta(days, workers) },
  ];
}
