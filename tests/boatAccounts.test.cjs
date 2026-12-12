const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const { webcrypto } = require("node:crypto");

function load(path, dependencies = {}, storage) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  new Function("exports", "require", "localStorage", "crypto", code)(
    exports, id => dependencies[id] ?? require(id), storage, webcrypto,
  );
  return exports;
}
function setup() {
  const data = new Map();
  const storage = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    key: index => [...data.keys()][index] ?? null,
    get length() { return data.size; },
  };
  const beta = load("src/app/lib/tripBeta.ts");
  const reports = load("src/app/lib/reportPdf.ts", { "./brand": {}, "./pdfAssets": {} });
  const payroll = load("src/app/lib/payroll.ts", { "./tripBeta": beta, "./reportPdf": reports });
  const admin = load("src/app/lib/admin.ts", { "./subscription": { readOffers: () => [] } }, storage);
  const accounts = load("src/app/lib/boatAccounts.ts", { "./admin": admin, "./payroll": payroll, "./reportPdf": reports }, storage);
  const trip = {
    id: "trip-A", vesselId: "shared-boat", tripNumber: 1, startDate: "2026-07-01", endDate: "2026-07-06",
    days: 6, workers: 1, owners: 1, ownerPct: 60, workerPct: 40,
    fishSoldAmount: 20000, fuelCost: 0, iceCost: 0, rationTotal: 3000, commissionAmount: 7000,
    travelExpenditure: 0, miscExpenses: 0, netAfterDeductions: 10000, ownerShare: 6000,
    workersShare: 4000, perWorkerShare: 4000, perOwnerShare: 6000, harbourCommissionPct: 0,
    harbourCommissionType: "fixed", harbourPaid: false, rationTitle: "EXPENSE",
    rationItems: [{ id: "beta", label: "BETA", amount: 3000 }],
  };
  const save = (key, value) => storage.setItem(key, JSON.stringify(value));
  for (const account of ["customer-A", "customer-B"]) {
    save(`kanaku_workspace_v1:${account}:shared-boat`, {
      vessel: { id: "shared-boat", name: `Boat ${account}`, displayName: `Boat ${account}`, category: "BOAT", regNumber: account },
      trips: [trip], equipment: [{ id: "engine", name: "Engine", cost: 4000, date: "2026-01-01", category: "Engine", frequency: "yearly" }],
    });
    save(`kanaku_documents_v1:${account}:shared-boat`, [{ id: "licence", label: `Document ${account}`, docNumber: `DOC-${account}`, expiryDate: "2027-01-01" }]);
  }
  save("kanaku_payroll_v2:customer-A:shared-boat", {
    crew: [{ id: "crew-A", name: "Sample employee A", role: "Fisherman", bank: "Demo bank", last4: "1234567890", upi: "private-upi@secret", ifsc: "PRIVATE-IFSC", holder: "PRIVATE-HOLDER", verified: false }],
    salaries: [{ id: "salary-A", crewId: "crew-A", month: "2026-07", mode: "monthly", rate: 5000, days: 1, percentage: 0, tripIds: [], extra: 0, bonus: 0, advance: 0, deduction: 0, demoTrip: 0 }],
    transfers: [], audit: [], payDate: "", sampleCrewVersion: 1,
  });
  save("kanaku_subscription_v1:customer-A", {
    receipts: [{ id: "receipt-secret", vesselId: "shared-boat", vesselName: "Boat customer-A", startsAt: "2026-01-01", expiresAt: "2027-01-01", total: 15000 }],
  });
  storage.setItem("kanaku_active_workspace_v1", "original-active-workspace");
  save("kanaku_session", { user_id: "current-customer" });
  return { data, storage, save, trip, accounts };
}

test("both staff roles can read boat accounting without changing the customer session or records", () => {
  const { accounts, data } = setup();
  const before = JSON.stringify([...data]);
  for (const role of ["owner", "developer"]) {
    const view = accounts.readBoatAccount(role, "customer-A", "shared-boat");
    assert.equal(view.vessel.displayName, "Boat customer-A");
    assert.equal(view.trips, 1);
    assert.ok(view.sections.some(section => section.title.includes("Payroll 2026-07")));
    assert.ok(view.sections.some(section => section.title === "Yearly equipment & capital extras · outside trip expenses"));
  }
  assert.equal(JSON.stringify([...data]), before);
});

test("same boat IDs under different customer accounts cannot mix payroll or document records", () => {
  const { accounts } = setup();
  const viewA = JSON.stringify(accounts.readBoatAccount("owner", "customer-A", "shared-boat"));
  const viewB = JSON.stringify(accounts.readBoatAccount("developer", "customer-B", "shared-boat"));
  assert.ok(viewA.includes("Document customer-A"));
  assert.ok(!viewA.includes("Document customer-B"));
  assert.ok(!viewB.includes("Sample employee A"));
  assert.ok(viewB.includes("Document customer-B"));
});

test("bank credentials are masked for both roles and platform billing is restricted for developer", () => {
  const { accounts } = setup();
  for (const role of ["owner", "developer"]) {
    const view = JSON.stringify(accounts.readBoatAccount(role, "customer-A", "shared-boat"));
    for (const secret of ["1234567890", "private-upi@secret", "PRIVATE-IFSC", "PRIVATE-HOLDER"]) assert.ok(!view.includes(secret));
    assert.ok(view.includes("7890"));
    if (role === "developer") assert.ok(!view.includes("receipt-secret"));
    else assert.ok(view.includes("receipt-secret"));
  }
});

test("opening accounts is audited once by the access operation and does not activate a workspace", () => {
  const { accounts, storage } = setup();
  accounts.openBoatAccount("developer", "customer-A", "shared-boat");
  const entries = JSON.parse(storage.getItem("kanaku_admin_audit_v1"));
  assert.equal(entries.length, 1);
  assert.equal(entries[0].role, "developer");
  assert.equal(entries[0].action, "Boat accounts opened");
  assert.equal(storage.getItem("kanaku_active_workspace_v1"), "original-active-workspace");
  assert.equal(JSON.parse(storage.getItem("kanaku_session")).user_id, "current-customer");
});

test("unknown boats, invalid roles and mixed-vessel trip records fail without overwriting data", () => {
  const { accounts, data, storage, save, trip } = setup();
  const before = JSON.stringify([...data]);
  assert.throws(() => accounts.readBoatAccount("customer", "customer-A", "shared-boat"));
  assert.throws(() => accounts.readBoatAccount("owner", "unknown-customer", "shared-boat"));
  assert.throws(() => accounts.readBoatAccount("owner", "customer-A", "unknown-boat"));
  assert.equal(JSON.stringify([...data]), before);
  const key = "kanaku_workspace_v1:customer-A:shared-boat";
  const workspace = JSON.parse(storage.getItem(key));
  save(key, { ...workspace, trips: [{ ...trip, vesselId: "another-boat" }] });
  assert.throws(() => accounts.readBoatAccount("owner", "customer-A", "shared-boat"));
  assert.equal(JSON.parse(storage.getItem(key)).trips[0].vesselId, "another-boat");
});

test("corrupt optional payroll shows a warning instead of inventing or seeding employees", () => {
  const { accounts, storage } = setup();
  const key = "kanaku_payroll_v2:customer-A:shared-boat";
  storage.setItem(key, "{broken");
  const view = accounts.readBoatAccount("owner", "customer-A", "shared-boat");
  assert.ok(view.warnings.some(warning => warning.includes("Payroll")));
  assert.equal(storage.getItem(key), "{broken");
});
