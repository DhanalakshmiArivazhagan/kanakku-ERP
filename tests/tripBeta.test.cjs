const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const beta = {};
new Function("exports", ts.transpileModule(fs.readFileSync("src/app/lib/tripBeta.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText)(beta);

test("six days automatically calculates ₹3,000 per head and ₹60,000 for 20 crew", () => {
  assert.equal(beta.calculateTripBeta(6, 1), 3000);
  assert.equal(beta.calculateTripBeta(6, 20), 60000);
  assert.equal(beta.calculateTripBeta(6, 19), 57000);
  assert.equal(beta.calculateTripBeta(7, 20), 70000);
});

test("ration total and saved BETA include the automatic amount exactly once", () => {
  const original = [
    { id: "food", label: "Food", amount: 2000 },
    { id: "old", label: "BETA", amount: 0 },
    { id: "duplicate", label: " betta ", amount: 1200 },
  ];
  const calculated = beta.withAutomaticTripBeta(original, 6, 20);
  assert.equal(calculated.filter(item => beta.isBetaLabel(item.label)).length, 1);
  assert.equal(calculated.find(item => item.label === "BETA").amount, 60000);
  assert.equal(calculated.reduce((sum, item) => sum + item.amount, 0), 62000);
  assert.equal(original[1].amount, 0);
  const updated = beta.withAutomaticTripBeta(calculated, 6, 19);
  assert.equal(updated.find(item => item.label === "BETA").amount, 57000);
  assert.equal(updated.length, 2);
});

test("missing trip dates or no selected crew gives zero, not a guessed allowance", () => {
  for (const [days, crew] of [[0, 20], [6, 0], [-1, 20], [6, -1], [NaN, 20], [6.5, 20], [6, 1.5]]) {
    assert.equal(beta.calculateTripBeta(days, crew), 0);
  }
});
