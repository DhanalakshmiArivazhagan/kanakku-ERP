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
  new Function("exports", "require", "crypto", "localStorage", code)(
    exports, id => dependencies[id] ?? require(id), webcrypto, storage,
  );
  return exports;
}
const samples = load("src/app/lib/crewSamples.ts");
const empty = () => ({ crew: [], salaries: [], transfers: [], audit: [], payDate: "" });

test("adds 20 unique sample employees with fictional bank profiles but no salaries or payments", () => {
  const store = samples.withSampleCrewNames(empty());
  assert.equal(store.crew.length, 20);
  assert.equal(new Set(store.crew.map(member => member.id)).size, 20);
  assert.equal(new Set(store.crew.map(member => member.name)).size, 20);
  assert.ok(store.crew.every(member => member.role.includes("Demo") && member.bank === "KANAKU Demo Bank (Sandbox)" && member.upi.endsWith("@kanaku.invalid") && member.verified));
  assert.equal(new Set(store.crew.map(member => member.last4)).size, 20);
  assert.ok(store.crew.every(member => /^\d{4}$/.test(member.last4) && member.ifsc === "DEMO0000001" && member.holder === member.name));
  assert.equal(store.salaries.length, 0);
  assert.equal(store.transfers.length, 0);
});

test("backfills existing name-only samples once without changing saved IDs or payroll", () => {
  const original = samples.withSampleCrewNames(empty());
  const previous = {
    ...original,
    sampleCrewVersion: 1,
    crew: original.crew.map(member => ({ ...member, bank: "", last4: "", ifsc: "", upi: "", verified: false })),
    salaries: [{ id: "salary-existing" }],
    transfers: [{ id: "payment-existing" }],
  };
  const upgraded = samples.withSampleCrewNames(previous);
  assert.deepEqual(upgraded.crew.map(member => member.id), previous.crew.map(member => member.id));
  assert.ok(upgraded.crew.every(member => member.bank.includes("Sandbox")));
  assert.equal(upgraded.salaries, previous.salaries);
  assert.equal(upgraded.transfers, previous.transfers);
  assert.equal(upgraded.sampleCrewVersion, 2);
  assert.equal(samples.withSampleCrewNames(upgraded), upgraded);
});

test("never overwrites edited or partial bank profiles, and does not recreate deleted samples", () => {
  const initial = samples.withSampleCrewNames(empty());
  const custom = { ...initial.crew[0], bank: "Edited bank", ifsc: "", upi: "", last4: "", verified: false };
  const original = { ...initial, sampleCrewVersion: 1, crew: [custom, ...initial.crew.slice(2)] };
  const upgraded = samples.withSampleCrewNames(original);
  assert.equal(upgraded.crew.length, 19);
  assert.equal(upgraded.crew[0], custom);
  assert.equal(upgraded.crew[0].ifsc, "");
  assert.equal(upgraded.crew[0].verified, false);
});

test("a previous migration marker does not hide an untouched empty sample bank profile", () => {
  const source = samples.withSampleCrewNames(empty());
  const missing = { ...source, crew: source.crew.map((member, index) => index === 0 ? { ...member, bank: "", last4: "", ifsc: "", upi: "", verified: false } : member) };
  const repaired = samples.withSampleCrewNames(missing);
  assert.equal(repaired.crew[0].bank, "KANAKU Demo Bank (Sandbox)");
  assert.equal(repaired.crew[0].id, source.crew[0].id);
  assert.equal(repaired.crew.length, 20);
  assert.equal(samples.withSampleCrewNames(repaired), repaired);
});

test("explicit apply action supports old sample roles and preserves custom banks", () => {
  const source = {
    ...empty(),
    crew: [
      { id: "legacy", name: " arumugam ", role: "Skipper", holder: "Arumugam", bank: "", last4: "", ifsc: "", upi: "", verified: false },
      { id: "edited", name: "Balan", role: "Fisherman", holder: "Balan", bank: "Existing bank", last4: "1111", ifsc: "", upi: "", verified: false },
      { id: "not-sample", name: "Other employee", role: "Fisherman", holder: "Other employee", bank: "", last4: "", ifsc: "", upi: "", verified: false },
    ],
  };
  assert.equal(samples.withSampleBankDetails(source), source);
  const updated = samples.withSampleBankDetails(source, true);
  assert.equal(updated.crew[0].bank, "KANAKU Demo Bank (Sandbox)");
  assert.equal(updated.crew[0].id, "legacy");
  assert.equal(updated.crew[0].upi, "arumugam@kanaku.invalid");
  assert.equal(updated.crew[1], source.crew[1]);
  assert.equal(updated.crew[2], source.crew[2]);
  assert.equal(updated.salaries, source.salaries);
  assert.equal(updated.transfers, source.transfers);
  assert.equal(samples.withSampleBankDetails(updated, true), updated);
});

test("preserves existing employees, salaries and transfers; skips duplicate names", () => {
  const original = { id: "existing", name: " arumugam ", role: "Existing skipper" };
  const source = { ...empty(), crew: [original], salaries: [{ id: "salary" }], transfers: [{ id: "payment" }] };
  const seeded = samples.withSampleCrewNames(source);
  assert.equal(seeded.crew.length, 20);
  assert.equal(seeded.crew[0], original);
  assert.equal(seeded.salaries, source.salaries);
  assert.equal(seeded.transfers, source.transfers);
  assert.equal(source.crew.length, 1);
  assert.equal(samples.withSampleCrewNames(seeded), seeded);
});

test("demo storage seeding is idempotent and does not seed non-demo accounts", () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  let userId = "demo-phone-6383479548";
  const crew = load("src/app/lib/crew.ts", {
    "./db": { getSession: () => ({ user_id: userId }) },
    "./crewSamples": samples,
    "./payroll": { emptyStore: empty, logAction: (store, action) => ({ ...store, audit: [...store.audit, { action }] }) },
  }, storage);
  assert.equal(crew.readCrewStore("boat-1").crew.length, 20);
  assert.equal(crew.readCrewStore("boat-1").audit.length, 1);
  userId = "non-demo-account";
  assert.equal(crew.readCrewStore("boat-1").crew.length, 0);
  const key = crew.crewStorageKey("boat-1");
  assert.equal(storage.getItem(key), null);
  userId = "demo-phone-6383479548";
  const demoKey = crew.crewStorageKey("boat-bad");
  storage.setItem(demoKey, "{broken");
  assert.throws(() => crew.readCrewStore("boat-bad"));
  assert.equal(storage.getItem(demoKey), "{broken");
});
