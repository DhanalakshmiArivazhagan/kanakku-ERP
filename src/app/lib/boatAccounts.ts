import { adminSnapshot, recordAudit, type AdminRole } from "./admin";
import { breakdown, currency, type PayrollStore } from "./payroll";
import { reportSections, type ReportSection } from "./reportPdf";
import type { EquipmentPurchase, Trip, Vessel, VesselDocument } from "../components/types";

export type BoatAccount = {
  vessel: Vessel;
  trips: number;
  sections: ReportSection[];
  warnings: string[];
};

export function readBoatAccount(role: AdminRole, account: string, vesselId: string): BoatAccount {
  if (role !== "owner" && role !== "developer") throw new Error("A staff preview session is required.");
  const snapshot = adminSnapshot();
  const boat = snapshot.boats.find(item => item.id === vesselId && item.account === account);
  if (!boat?.workspaceKey) throw new Error("This boat is not in the registered browser-local directory.");
  const workspace = JSON.parse(localStorage.getItem(boat.workspaceKey) ?? "null");
  if (workspace?.vessel?.id !== vesselId || !Array.isArray(workspace.trips)) throw new Error("This boat’s saved accounts could not be read. No records were changed.");
  const trips = workspace.trips as Trip[];
  const required = ["fishSoldAmount", "fuelCost", "iceCost", "rationTotal", "commissionAmount", "travelExpenditure", "miscExpenses", "netAfterDeductions", "ownerShare", "workersShare", "perWorkerShare", "perOwnerShare"] as const;
  if (trips.some(trip => !trip || trip.vesselId !== vesselId || typeof trip.startDate !== "string" || typeof trip.endDate !== "string" || required.some(field => !Number.isFinite(trip[field])))) {
    throw new Error("A trip is incomplete or belongs to another boat. The account view is blocked rather than showing incorrect totals.");
  }
  const warnings: string[] = [];
  const equipment = Array.isArray(workspace.equipment) ? workspace.equipment as EquipmentPurchase[] : [];
  if (!Array.isArray(workspace.equipment)) warnings.push("Yearly equipment records are missing from this saved workspace.");
  if (equipment.some(item => !item || typeof item.name !== "string" || !Number.isFinite(item.cost))) throw new Error("Equipment records are incomplete. No records were changed.");
  const vessel: Vessel = { ...workspace.vessel, displayName: workspace.vessel.displayName || workspace.vessel.name || "Unnamed boat" };
  const sections = reportSections(trips, equipment, vessel);
  const optional = (key: string, label: string): unknown => {
    try { return JSON.parse(localStorage.getItem(key) ?? "null"); }
    catch { warnings.push(`${label} could not be read. Existing data was not changed.`); return null; }
  };
  // Read the selected customer's keys directly; never activate or seed their workspace.
  const payroll = optional(`kanaku_payroll_v2:${account}:${vesselId}`, "Payroll") as PayrollStore | null;
  if (payroll) {
    try {
      if (![payroll.crew, payroll.salaries, payroll.transfers, payroll.audit].every(Array.isArray)) throw new Error();
      const payrollSections: ReportSection[] = [{
        title: "Saved crew · bank details masked",
        rows: payroll.crew.length ? payroll.crew.map(member => [
          member.name,
          `${member.role} · ${member.bank || "Bank not saved"} · •••• ${String(member.last4 || "----").slice(-4)} · ${member.verified ? "Demo verified only" : "Unverified"}`,
        ]) : [["Crew", "No saved crew for this boat."]],
      }];
      for (const salary of payroll.salaries) {
        const detail = breakdown(salary, trips);
        if (!Number.isFinite(detail.net)) throw new Error();
        payrollSections.push({
          title: `Payroll ${salary.month} · ${payroll.crew.find(member => member.id === salary.crewId)?.name || "Crew member"}`,
          rows: [
            ["Mode / salary multiplier", `${salary.mode} / ${salary.salaryMultiplier ?? 1}×`],
            ["Basic / trip earnings", `${currency(detail.basic)} / ${currency(detail.trip)}`],
            ["Salary top-up", currency(detail.salaryTopUp)], ["BETA", `${currency(detail.beta)} · ${detail.betaDays} sea days · ${salary.betaMultiplier ?? 1}×`],
            ["Extra / bonus", `${currency(salary.extra)} / ${currency(salary.bonus)}`],
            ["Advance / deductions", `${currency(salary.advance)} / ${currency(salary.deduction)}`],
            ["Recorded salary entitlement", currency(detail.net)],
            ["Status", salary.frozen !== undefined ? "Locked by a sandbox payment attempt" : "Not locked · entitlement is not proof of payment"],
          ],
        });
      }
      payrollSections.push({
        title: "Payroll payment history · sandbox only",
        rows: payroll.transfers.length ? payroll.transfers.map(transfer => [
          `${transfer.date} · ${transfer.name}`,
          `${transfer.id} · ${transfer.method} · ${transfer.status} · ${currency(transfer.amount)} · no real bank transfer verified`,
        ]) : [["Transfers", "No sandbox transfers recorded."]],
      }, {
        title: "Payroll activity",
        rows: payroll.audit.length ? payroll.audit.map(entry => [entry.date, entry.action]) : [["Activity", "No local payroll activity recorded."]],
      });
      sections.push(...payrollSections);
    } catch { warnings.push("Some payroll records are incomplete. Payroll detail was not included; no records were modified."); }
  } else sections.push({ title: "Payroll", rows: [["Records", "No readable payroll ledger found for this customer and boat. Opening accounts does not create sample employees or salaries."]] });
  const legacy = optional(`kanaku_payroll_v1:${account}:${vesselId}`, "Earlier payroll ledger") as {
    name: string; period: string; gross: number; advance: number; payments: { amount: number; date: string }[];
  }[] | null;
  if (legacy !== null) {
    if (Array.isArray(legacy) && legacy.every(entry => entry && typeof entry.name === "string" && Number.isFinite(entry.gross) && Number.isFinite(entry.advance) && Array.isArray(entry.payments) && entry.payments.every(payment => payment && Number.isFinite(payment.amount)))) {
      sections.push({
        title: "Earlier payroll ledger · separate records, not merged",
        rows: legacy.length ? legacy.flatMap(entry => [
          [`${entry.name} · ${entry.period}`, `Gross ${currency(entry.gross)} · advance ${currency(entry.advance)}`],
          ...entry.payments.map(payment => [`Recorded payment · ${payment.date}`, `${currency(payment.amount)} · not bank-verified`]),
        ] as [string, string][]) : [["Entries", "No entries in the earlier ledger."]],
      });
    } else warnings.push("Earlier payroll records are incomplete and could not be displayed.");
  }
  const documents = optional(`kanaku_documents_v1:${account}:${vesselId}`, "Documents") as VesselDocument[] | null;
  const readableDocuments = Array.isArray(documents) && documents.every(doc => doc && typeof doc.label === "string" && typeof doc.docNumber === "string" && typeof doc.expiryDate === "string");
  if (documents !== null && !readableDocuments) warnings.push("Documents have an unreadable format.");
  sections.push({
    title: "Vessel documents",
    rows: Array.isArray(documents) && readableDocuments && documents.length ? documents.map(doc => [doc.label || "Document", `Number: ${doc.docNumber || "Not recorded"} · expiry: ${doc.expiryDate || "Not recorded"}`]) : [["Documents", "No saved document details for this customer and boat."]],
  });
  const receipts = snapshot.receipts.filter(receipt => receipt.account === account && receipt.vesselId === vesselId);
  sections.push({
    title: "Boat subscription · sandbox",
    rows: receipts.length ? receipts.map(receipt => [
      `${receipt.startsAt} → ${receipt.expiresAt}`,
      role === "owner" ? `${receipt.id} · simulated total ${currency(receipt.total)} · no real payment verified` : "Recorded demo plan period · platform billing amounts restricted",
    ]) : [["Plans", "No saved sandbox plan for this boat."]],
  });
  return { vessel, trips: trips.length, sections, warnings };
}

export function openBoatAccount(role: AdminRole, account: string, vesselId: string): BoatAccount {
  const view = readBoatAccount(role, account, vesselId);
  recordAudit(role, "Boat accounts opened", `Read-only access · ${view.vessel.displayName} · boat ${vesselId} · customer ${account}`);
  return view;
}
