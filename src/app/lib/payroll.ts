import type { Trip } from "../components/types";
import { downloadBrandedPDF } from "./reportPdf";
import { BETA_DAILY_RATE } from "./tripBeta";
export { BETA_DAILY_RATE } from "./tripBeta";

export type SalaryMode = "share" | "monthly" | "daily" | "hybrid";
export type TransferStatus = "Processing" | "Success" | "Failed" | "Pending";
export type Crew = { id: string; name: string; role: string; holder: string; bank: string; last4: string; ifsc: string; upi: string; verified: boolean };
export function matchingCrew(crew: Crew[], query: string): Crew[] {
  const normalized = query.normalize("NFKC").trim().toLocaleLowerCase();
  return crew.filter(member => member.name.normalize("NFKC").toLocaleLowerCase().includes(normalized));
}
export function maskedUpi(value: string): string {
  const separator = value.lastIndexOf("@");
  return separator > 0 ? `${value[0]}•••${value.slice(separator)}` : "Not added";
}
export type Salary = { id: string; crewId: string; month: string; mode: SalaryMode; rate: number; days: number; percentage: number; tripIds: string[]; extra: number; bonus: number; advance: number; deduction: number; demoTrip: number; salaryMultiplier?: 1 | 2; betaAmount?: number; betaMultiplier?: 1 | 2; betaMode?: "per-day" | "manual"; betaTripIds?: string[]; frozen?: number; frozenBasic?: number; frozenTrip?: number; frozenSalaryTopUp?: number; frozenBeta?: number; frozenBetaDays?: number };
export type Transfer = { id: string; crewId: string; name: string; boat: string; month: string; date: string; method: "Bank" | "UPI"; destination: string; amount: number; status: TransferStatus; allocations: { salaryId: string; amount: number }[]; outcome: "Success" | "Failed" | "Pending"; breakdown: { label: string; amount: number }[] };
export type PayrollStore = { crew: Crew[]; salaries: Salary[]; transfers: Transfer[]; audit: { id: string; date: string; action: string }[]; payDate: string; sampleCrewVersion?: number };
export const round = (amount: number) => Math.round(amount * 100) / 100;
export const currency = (amount: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(amount);
export const currentMonth = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`; };
export const emptyStore = (): PayrollStore => ({ crew: [], salaries: [], transfers: [], audit: [], payDate: "" });
export function betaTripsForSalary(salary: Salary, trips: Trip[]): Trip[] {
  return trips.filter(trip =>
    (salary.betaTripIds ?? []).includes(trip.id) &&
    trip.endDate.slice(0, 7) === salary.month &&
    Number.isInteger(trip.days) && trip.days > 0 &&
    (!trip.crewMembers || trip.crewMembers.some(member => member.id === salary.crewId))
  );
}
export function breakdown(salary: Salary, trips: Trip[]) {
  const basic = salary.frozenBasic ?? (salary.mode === "share" ? 0 : round(salary.rate * (salary.mode === "daily" ? salary.days : 1)));
  const trip = salary.frozenTrip ?? (salary.mode === "monthly" || salary.mode === "daily" ? 0 : round(salary.demoTrip + trips.filter(item => salary.tripIds.includes(item.id) && item.endDate.slice(0, 7) === salary.month && (!item.crewMembers || item.crewMembers.some(member => member.id === salary.crewId))).reduce((total, item) => total + Math.max(0, item.vallam_perShare !== undefined || salary.percentage === 0 ? item.perWorkerShare : item.workersShare * salary.percentage / 100), 0)));
  const salaryTopUp = salary.frozenSalaryTopUp ?? (salary.frozen !== undefined ? 0 : round((basic + trip) * ((salary.salaryMultiplier ?? 1) - 1)));
  const betaDays = salary.frozenBetaDays ?? (salary.frozen !== undefined || salary.betaMode !== "per-day" ? 0 : betaTripsForSalary(salary, trips).reduce((days, trip) => days + trip.days, 0));
  const betaBase = salary.betaMode === "per-day" ? betaDays * BETA_DAILY_RATE : salary.betaAmount ?? 0;
  const beta = salary.frozenBeta ?? (salary.frozen !== undefined ? 0 : round(betaBase * (salary.betaMultiplier ?? 1)));
  const net = salary.frozen ?? Math.max(0, round(basic + trip + salaryTopUp + beta + salary.extra + salary.bonus - salary.advance - salary.deduction));
  return { basic, trip, salaryTopUp, beta, betaDays, net };
}
export function remaining(salary: Salary, store: PayrollStore, trips: Trip[], reserve = false) {
  const settled = store.transfers.filter(item => item.status === "Success" || (reserve && (item.status === "Pending" || item.status === "Processing"))).flatMap(item => item.allocations).filter(item => item.salaryId === salary.id).reduce((total, allocation) => total + allocation.amount, 0);
  return Math.max(0, round(breakdown(salary, trips).net - settled));
}
export function payable(crewId: string, month: string, store: PayrollStore, trips: Trip[], reserve = true) {
  return round(store.salaries.filter(item => item.crewId === crewId && item.month <= month).reduce((total, item) => total + remaining(item, store, trips, reserve), 0));
}
export function logAction(store: PayrollStore, action: string): PayrollStore {
  return { ...store, audit: [{ id: crypto.randomUUID(), date: new Date().toISOString(), action }, ...store.audit] };
}
export async function downloadReceipt(transfer: Transfer) {
  await downloadBrandedPDF([
    { title: "Sandbox payroll receipt", rows: [
      ["Important", "DEMONSTRATION ONLY — NO MONEY MOVED. Not proof of a real bank payment."],
      ["Transaction reference", transfer.id], ["Recorded status", transfer.status],
      ["Crew member", transfer.name], ["Boat", transfer.boat], ["Payroll month", transfer.month],
      ["Recorded date", new Date(transfer.date).toLocaleString("en-IN")],
      ["Method", transfer.method], ["Destination", transfer.destination],
    ] },
    { title: "Payment breakdown", rows: [
      ...transfer.breakdown.map(item => [item.label, currency(item.amount)] as [string, string]),
      ["Demo transfer total", currency(transfer.amount)],
      ["Settlement note", "Failed or pending receipts do not indicate settled salary. All statuses are sandbox simulations."],
    ] },
  ], "Payroll receipt", `KANAKU-sandbox-${transfer.id}.pdf`);
}
