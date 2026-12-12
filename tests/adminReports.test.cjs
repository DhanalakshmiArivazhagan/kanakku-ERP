const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const ts = require("typescript");
const ExcelJS = require("exceljs");

function loadTypeScript(sourcePath) {
  const code = ts.transpileModule(fs.readFileSync(sourcePath, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  const filename = path.resolve(sourcePath);
  const compiled = new Module(filename, module);
  compiled.filename = filename;
  compiled.paths = module.paths;
  compiled._compile(code, filename);
  return compiled.exports;
}
const { buildAdminReport, adminReportPDFSections } = loadTypeScript("src/app/lib/adminReports.ts");
const { createAdminReportWorkbook } = loadTypeScript("src/app/lib/adminReportExcel.ts");
const now = new Date("2026-08-15T12:00:00Z");
const receipt = {
  id: "receipt-secret", account: "account-secret", vesselId: "boat-id-secret", vesselName: "boat-name-secret",
  createdAt: "2026-07-10T12:00:00Z", startsAt: "2026-07-10T12:00:00Z", expiresAt: "2027-07-10T12:00:00Z",
  subtotal: 15000, discount: 1500, total: 13500, code: "coupon-secret", mode: "sandbox",
};
function snapshot() {
  return {
    boats: [{ id: "boat-id-secret", account: "account-secret", name: "boat-name-secret", registration: "registration-secret", category: "BOAT", trips: 2 }],
    receipts: [receipt, { ...receipt }, { ...receipt, id: "receipt-2", createdAt: "2026-08-10T12:00:00Z", discount: 0, total: 15000, code: undefined }],
    offers: [{ code: "coupon-secret", kind: "percent", value: 10 }, { code: "referral-secret", kind: "percent", value: 10, referralOwner: "account-secret" }],
    audit: [{ id: "event-1", at: "2026-07-10T12:00:00Z", role: "owner", action: "Coupon created", detail: "detail-secret" }],
    unreadable: 0,
  };
}
const allTime = { from: "", to: "" };
const summaryValue = (report, metric) => report.tables.find(table => table.name === "Summary").rows.find(row => row[0] === metric)[1];

test("subscription totals deduplicate receipts and reconcile discounts", () => {
  const report = buildAdminReport(snapshot(), "owner", allTime, now);
  assert.equal(summaryValue(report, "Subscription receipts in period"), 2);
  assert.equal(summaryValue(report, "Gross subscription billing (simulated INR)"), 30000);
  assert.equal(summaryValue(report, "Discounts (simulated INR)"), 1500);
  assert.equal(summaryValue(report, "Net subscription revenue (simulated INR)"), 28500);
});

test("date filters include both boundaries, and reject reversed or invalid dates", () => {
  const report = buildAdminReport(snapshot(), "owner", { from: "2026-07-10", to: "2026-07-10" }, now);
  assert.equal(summaryValue(report, "Subscription receipts in period"), 1);
  assert.equal(summaryValue(report, "Audit events in period"), 1);
  assert.throws(() => buildAdminReport(snapshot(), "owner", { from: "2026-08-10", to: "2026-07-10" }, now));
  assert.throws(() => buildAdminReport(snapshot(), "owner", { from: "2026-02-30", to: "" }, now));
});

test("developer report removes financial, customer and marketing details before either export", () => {
  const report = buildAdminReport(snapshot(), "developer", allTime, now);
  const content = JSON.stringify(report) + JSON.stringify(adminReportPDFSections(report));
  for (const secret of ["account-secret", "boat-id-secret", "boat-name-secret", "registration-secret", "coupon-secret", "referral-secret", "detail-secret", "13500", "28500"]) {
    assert.ok(!content.includes(secret), `Unexpected restricted value: ${secret}`);
  }
  assert.equal(summaryValue(report, "Subscription receipts in period"), 2);
  assert.ok(!report.tables.some(table => table.name === "Subscriptions"));
});

test("empty and malformed receipt records are reported honestly", () => {
  const empty = buildAdminReport({ boats: [], receipts: [], offers: [], audit: [], unreadable: 0 }, "owner", allTime, now);
  assert.equal(summaryValue(empty, "Net subscription revenue (simulated INR)"), 0);
  const data = snapshot();
  data.receipts.push({ ...receipt, id: "bad", total: NaN });
  const report = buildAdminReport(data, "owner", allTime, now);
  assert.equal(report.tables[0].rows.find(row => row[0] === "Invalid receipts excluded")[1], 1);
  assert.equal(summaryValue(report, "Net subscription revenue (simulated INR)"), 28500);
});

test("real XLSX round-trip preserves numeric amounts and safe text cells", async () => {
  const data = snapshot();
  data.boats[0].name = "=HYPERLINK(\"untrusted\")";
  const report = buildAdminReport(data, "owner", allTime, now);
  const workbook = await createAdminReportWorkbook(report);
  const restored = new ExcelJS.Workbook();
  await restored.xlsx.load(await workbook.xlsx.writeBuffer());
  assert.equal(restored.worksheets.length, report.tables.length);
  assert.equal(restored.getWorksheet("Subscriptions").getCell("H6").value, 15000);
  assert.equal(restored.getWorksheet("Subscriptions").getCell("J6").value, 13500);
  assert.equal(restored.getWorksheet("Boats").getCell("A6").value, "=HYPERLINK(\"untrusted\")");
  assert.equal(restored.getWorksheet("Boats").getCell("A6").type, ExcelJS.ValueType.String);
  const developer = await createAdminReportWorkbook(buildAdminReport(data, "developer", allTime, now));
  assert.equal(developer.getWorksheet("Subscriptions"), undefined);
});
