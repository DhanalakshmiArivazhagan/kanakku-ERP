import type { AdminRole, adminSnapshot } from "./admin";

export type ReportCell = string | number | boolean;
export type ReportTable = { name: string; columns: string[]; rows: ReportCell[][] };
export type AdminReport = { period: string; generatedAt: string; role: AdminRole; tables: ReportTable[] };
export type ReportRange = { from: string; to: string };
type Snapshot = ReturnType<typeof adminSnapshot>;

export function validateReportRange(range: ReportRange) {
  for (const date of [range.from, range.to]) {
    if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)) throw new Error("Choose valid report dates.");
  }
  if (range.from && range.to && range.from > range.to) throw new Error("The start date must be on or before the end date.");
}

export function buildAdminReport(snapshot: Snapshot, role: AdminRole, range: ReportRange, now = new Date()): AdminReport {
  if (role !== "owner" && role !== "developer") throw new Error("A staff preview session is required.");
  validateReportRange(range);
  const inRange = (iso: string) => {
    const date = new Date(iso);
    if (!Number.isFinite(date.getTime())) return false;
    const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    return (!range.from || day >= range.from) && (!range.to || day <= range.to);
  };
  const seen = new Set<string>();
  let excluded = 0;
  const receipts = snapshot.receipts.filter(receipt => {
    if (!receipt.id || ![receipt.total, receipt.subtotal, receipt.discount].every(value => typeof value === "number" && Number.isFinite(value) && value >= 0) || !Number.isFinite(Date.parse(receipt.createdAt))) { excluded++; return false; }
    const key = `${receipt.account}:${receipt.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return inRange(receipt.createdAt);
  });
  const audit = snapshot.audit.filter(entry => inRange(entry.at));
  const period = range.from || range.to ? `${range.from || "Beginning"} to ${range.to || "Present"}` : "All time";
  const owner = role === "owner";
  const total = (key: "total" | "subtotal" | "discount") => Math.round(receipts.reduce((sum, receipt) => sum + receipt[key], 0) * 100) / 100;
  const active = receipts.filter(receipt => Date.parse(receipt.startsAt) <= now.getTime() && Date.parse(receipt.expiresAt) > now.getTime()).length;
  const tables: ReportTable[] = [
    { name: "Report notes", columns: ["Item", "Detail"], rows: [
      ["Product", "KANAKU · Browser-local sandbox"], ["Reporting period", period],
      ["Generated at", now.toISOString()], ["Access", owner ? "Owner admin" : "Developer · restricted"],
      ["Scope", "Subscription receipts by recorded date and audit events by event date. Boats and offers are current snapshots, not historical additions."],
      ["Important", "Simulated billing only. No real collected revenue or verified bank payments. Not a permanent backup or a full customer accounting export."],
      ["Audit coverage", "Only actions already recorded in the local admin audit trail. Missing actions or deleted records cannot be reconstructed."],
      ["Unreadable source records", snapshot.unreadable], ["Invalid receipts excluded", excluded],
      ["Currency", "INR"], ["Developer restrictions", "Revenue, discounts, customer identifiers, coupon/referral codes and audit business details are excluded from developer exports."],
    ] },
    { name: "Summary", columns: ["Metric", "Value"], rows: [
      ["Registered boats (current)", snapshot.boats.length],
      ["Subscription receipts in period", receipts.length], ["Active receipt periods now (selected receipts)", active],
      ["Audit events in period", audit.length], ["Current coupon offers", snapshot.offers.filter(item => !item.referralOwner).length],
      ["Current referral codes", snapshot.offers.filter(item => Boolean(item.referralOwner)).length],
      ...(owner ? [
        ["Gross subscription billing (simulated INR)", total("subtotal")],
        ["Discounts (simulated INR)", total("discount")],
        ["Net subscription revenue (simulated INR)", total("total")],
        ["Real collected revenue", "Not connected / not verified"],
      ] as ReportCell[][] : [["Financial totals", "Restricted"]] as ReportCell[][]),
    ] },
    { name: "Boats", columns: owner ? ["Boat", "Registration", "Category", "Account", "Trips"] : ["Boat reference", "Category", "Trips"], rows: snapshot.boats.map((boat, index) => owner ? [boat.name, boat.registration || "Not recorded", boat.category, boat.account, boat.trips] : [`Boat ${index + 1}`, boat.category, boat.trips]) },
  ];
  if (owner) {
    tables.push(
      { name: "Subscriptions", columns: ["Receipt", "Account", "Boat", "Boat ID", "Recorded", "Starts", "Expires", "Gross INR", "Discount INR", "Net INR", "Code", "Status now", "Mode"], rows: receipts.map(item => [item.id, item.account, item.vesselName, item.vesselId, item.createdAt, item.startsAt, item.expiresAt, item.subtotal, item.discount, item.total, item.code || "", Date.parse(item.expiresAt) <= now.getTime() ? "Expired" : Date.parse(item.startsAt) > now.getTime() ? "Scheduled" : "Active", "Sandbox"]) },
      { name: "Coupons", columns: ["Code", "Type", "Value", "Enabled", "Expiry", "Usage limit", "Redemptions in period"], rows: snapshot.offers.filter(item => !item.referralOwner).map(item => [item.code, item.kind, item.value, item.active !== false, item.expiresAt || "No expiry", item.usageLimit ?? "Unlimited", receipts.filter(receipt => receipt.code === item.code).length]) },
      { name: "Referrals", columns: ["Code", "Referring account", "Redemptions in period", "Discounts in period INR"], rows: snapshot.offers.filter(item => item.referralOwner).map(item => { const matches = receipts.filter(receipt => receipt.code === item.code); return [item.code, item.referralOwner!, matches.length, matches.reduce((sum, receipt) => sum + receipt.discount, 0)]; }) },
    );
  }
  const counts = new Map<string, number>();
  audit.forEach(entry => counts.set(entry.action, (counts.get(entry.action) ?? 0) + 1));
  tables.push(
    { name: "Process totals", columns: ["Recorded process", "Events in period"], rows: [...counts].map(([action, count]) => [action, count]) },
    { name: "Audit activity", columns: ["Event", "Date", "Role", "Action", "Detail"], rows: audit.map(item => [item.id, item.at, item.role, item.action, owner ? item.detail : "Restricted business detail"]) },
  );
  return { period, generatedAt: now.toISOString(), role, tables };
}

export function adminReportPDFSections(report: AdminReport) {
  return report.tables.map(table => ({
    title: table.name,
    rows: table.rows.length
      ? table.rows.map((row, index) => [String(index + 1), table.columns.map((column, i) => `${column}: ${row[i] ?? ""}`).join("\n")] as [string, string])
      : [["Records", "No records in this reporting scope."]] as [string, string][],
  }));
}
