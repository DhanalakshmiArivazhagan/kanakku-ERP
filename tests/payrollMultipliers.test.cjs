const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");

const betaExports = {};
new Function("exports", ts.transpileModule(fs.readFileSync("src/app/lib/tripBeta.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText)(betaExports);
const exportsObject = {};
new Function("exports", "require", ts.transpileModule(fs.readFileSync("src/app/lib/payroll.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText)(exportsObject, id => id === "./tripBeta" ? betaExports : { downloadBrandedPDF: async () => {} });
const { breakdown, payable, remaining } = exportsObject;

const base = (changes = {}) => ({
  id: "salary-1", crewId: "crew-1", month: "2026-07", mode: "monthly",
  rate: 10000, days: 5, percentage: 0, tripIds: [], extra: 500, bonus: 1000,
  advance: 2000, deduction: 300, demoTrip: 0, ...changes,
});
const trip = {
  id: "trip-1", endDate: "2026-07-10", workersShare: 10000, perWorkerShare: 1000,
  crewMembers: [{ id: "crew-1", name: "Arumugam", role: "Skipper" }],
};

test("old salary records default to 1× with no new allowance", () => {
  const result = breakdown(base(), []);
  assert.equal(result.basic, 10000);
  assert.equal(result.salaryTopUp, 0);
  assert.equal(result.beta, 0);
  assert.equal(result.net, 9200);
});

test("2× salary doubles base earnings but not extras, bonuses or deductions", () => {
  const result = breakdown(base({ salaryMultiplier: 2 }), []);
  assert.equal(result.salaryTopUp, 10000);
  assert.equal(result.net, 19200);
});

test("BETA has its own normal amount and independent 2× switch", () => {
  assert.equal(breakdown(base({ betaAmount: 300 }), []).net, 9500);
  const betaOnly = breakdown(base({ betaAmount: 300, betaMultiplier: 2 }), []);
  assert.equal(betaOnly.beta, 600);
  assert.equal(betaOnly.salaryTopUp, 0);
  assert.equal(betaOnly.net, 9800);
  const both = breakdown(base({ salaryMultiplier: 2, betaAmount: 300, betaMultiplier: 2 }), []);
  assert.equal(both.net, 19800);
  assert.equal(breakdown(base({ salaryMultiplier: 1, betaAmount: 300, betaMultiplier: 1 }), []).net, 9500);
});

test("daily, trip share and hybrid salary earnings receive the same salary multiplier", () => {
  const daily = breakdown(base({ mode: "daily", rate: 1000, salaryMultiplier: 2 }), []);
  assert.equal(daily.basic, 5000);
  assert.equal(daily.salaryTopUp, 5000);
  const share = breakdown(base({ mode: "share", tripIds: ["trip-1"], salaryMultiplier: 2 }), [trip]);
  assert.equal(share.trip, 1000);
  assert.equal(share.salaryTopUp, 1000);
  const hybrid = breakdown(base({ mode: "hybrid", tripIds: ["trip-1"], salaryMultiplier: 2 }), [trip]);
  assert.equal(hybrid.salaryTopUp, 11000);
  assert.equal(trip.perWorkerShare, 1000);
  assert.equal(trip.workersShare, 10000);
});

test("a different employee or payroll month is not given this employee's top-up", () => {
  const nextMonth = base({ id: "next-month", month: "2026-08" });
  const otherCrew = base({ id: "other", crewId: "crew-2" });
  const doubled = base({ salaryMultiplier: 2 });
  const store = { crew: [], salaries: [doubled, nextMonth, otherCrew], transfers: [], audit: [], payDate: "" };
  assert.equal(payable("crew-1", "2026-07", store, []), 19200);
  assert.equal(payable("crew-2", "2026-07", store, []), 9200);
  assert.equal(breakdown(nextMonth, []).salaryTopUp, 0);
});

test("locked historical totals, including zero, do not change retroactively", () => {
  const old = base({ frozen: 9200, frozenBasic: 10000, frozenTrip: 0, salaryMultiplier: 2, betaAmount: 500, betaMultiplier: 2 });
  const result = breakdown(old, []);
  assert.equal(result.net, 9200);
  assert.equal(result.salaryTopUp, 0);
  assert.equal(result.beta, 0);
  assert.equal(breakdown({ ...old, frozen: 0 }, []).net, 0);
  const frozenNew = { ...old, frozen: 19800, frozenSalaryTopUp: 10000, frozenBeta: 600 };
  assert.equal(breakdown(frozenNew, []).beta, 600);
  assert.equal(breakdown(frozenNew, []).net, 19800);
});

test("successful or reserved payments subtract from the doubled balance only once", () => {
  const salary = base({ salaryMultiplier: 2, betaAmount: 300, betaMultiplier: 2 });
  const store = { salaries: [salary], transfers: [{ status: "Success", allocations: [{ salaryId: salary.id, amount: 10000 }] }] };
  assert.equal(remaining(salary, store, []), 9800);
  store.transfers.push({ status: "Pending", allocations: [{ salaryId: salary.id, amount: 5000 }] });
  assert.equal(remaining(salary, store, [], true), 4800);
  assert.equal(remaining(salary, store, [], false), 9800);
});

test("six sea days give ₹3,000 per employee, and 2× BETA gives ₹6,000", () => {
  const sixDays = { ...trip, days: 6 };
  const salary = base({ betaMode: "per-day", betaTripIds: [trip.id], betaAmount: 99999 });
  assert.equal(breakdown(salary, [sixDays]).betaDays, 6);
  assert.equal(breakdown(salary, [sixDays]).beta, 3000);
  assert.equal(breakdown({ ...salary, betaMultiplier: 2 }, [sixDays]).beta, 6000);
  assert.equal(breakdown({ ...salary, salaryMultiplier: 2 }, [sixDays]).beta, 3000);
});

test("BETA uses assigned sea days, not payroll wage days or all vessel trips", () => {
  const otherTrip = { ...trip, id: "trip-2", days: 4 };
  const salary = base({ mode: "daily", days: 30, betaMode: "per-day", betaTripIds: [trip.id, trip.id, otherTrip.id] });
  const result = breakdown(salary, [{ ...trip, days: 6 }, otherTrip, { ...trip, id: "unselected", days: 20 }]);
  assert.equal(result.betaDays, 10);
  assert.equal(result.beta, 5000);
  assert.equal(breakdown({ ...salary, betaTripIds: [] }, [trip]).beta, 0);
});

test("employees on leave, wrong-month trips and invalid durations do not earn trip BETA", () => {
  const salary = base({ betaMode: "per-day", betaTripIds: ["trip-1", "wrong-month", "invalid", "missing"] });
  const trips = [
    { ...trip, days: 6, crewMembers: [{ id: "someone-else" }] },
    { ...trip, id: "wrong-month", days: 6, endDate: "2026-08-10" },
    { ...trip, id: "invalid", days: NaN },
  ];
  assert.equal(breakdown(salary, trips).beta, 0);
});

test("fixed salary employees can receive BETA without allocating trip earnings", () => {
  const result = breakdown(base({ mode: "monthly", tripIds: [], betaMode: "per-day", betaTripIds: [trip.id] }), [{ ...trip, days: 6 }]);
  assert.equal(result.trip, 0);
  assert.equal(result.beta, 3000);
});

test("six-day crew total is per head, with 2× affecting only the chosen employee", () => {
  const crew = Array.from({ length: 20 }, (_, index) => ({ id: `crew-${index}` }));
  const sixDays = { ...trip, days: 6, crewMembers: crew };
  const total = crew.reduce((sum, member, index) => sum + breakdown(base({
    crewId: member.id, betaMode: "per-day", betaTripIds: [trip.id], betaMultiplier: index === 0 ? 2 : 1,
  }), [sixDays]).beta, 0);
  assert.equal(total, 63000);
});

test("frozen BETA days and amount do not change when trip duration changes", () => {
  const salary = base({ betaMode: "per-day", betaTripIds: [trip.id], betaMultiplier: 2, frozen: 15200, frozenBeta: 6000, frozenBetaDays: 6 });
  const result = breakdown(salary, [{ ...trip, days: 50 }]);
  assert.equal(result.betaDays, 6);
  assert.equal(result.beta, 6000);
  assert.equal(result.net, 15200);
});
