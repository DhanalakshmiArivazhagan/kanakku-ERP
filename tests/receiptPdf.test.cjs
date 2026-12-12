const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");

function loadSource(path, dependencies = {}, document) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  new Function("exports", "require", "document", code)(exports, id => dependencies[id] ?? require(id), document);
  return exports;
}
const assets = loadSource("src/app/lib/pdfAssets.ts");

test("failed optional fonts no longer reject receipt preparation", async () => {
  let attempted = 0;
  await assets.preparePDFFonts({ load: () => { attempted++; return Promise.reject(new Error("Font missing")); } }, 100);
  assert.equal(attempted, 3);
});

test("stalled font requests and missing FontFaceSet cannot block receipts", async () => {
  await assets.preparePDFFonts(undefined, 10);
  await assets.preparePDFFonts({ load: () => new Promise(() => {}) }, 10);
});

function receiptHarness(logoAvailable) {
  const texts = [];
  let images = 0;
  const context = {
    scale() {}, fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
    fillText(text) { texts.push(text); },
    drawImage() { images++; },
    measureText(text) { return { width: text.length * 6 }; },
  };
  const document = {
    fonts: { load: () => Promise.reject(new Error("Font unavailable")) },
    createElement: () => ({
      getContext: () => context,
      toDataURL: () => `data:image/jpeg;base64,${fs.readFileSync("tests/fixtures/receipt-page.jpg").toString("base64")}`,
    }),
  };
  const pdf = loadSource("src/app/lib/reportPdf.ts", {
    "./pdfAssets": assets,
    "./brand": { loadBrandImages: async () => {
      if (!logoAvailable) throw new Error("Logo unavailable");
      return { logo: { naturalWidth: 560, naturalHeight: 144 } };
    } },
  }, document);
  return { pdf, texts, get images() { return images; } };
}

for (const logoAvailable of [false, true]) {
  test(`real PDF generation completes with failed fonts and ${logoAvailable ? "available" : "failed"} logo`, async () => {
    const harness = receiptHarness(logoAvailable);
    const blob = await harness.pdf.createBrandedPDF([
      { title: "Sandbox receipt", rows: [["Important", "DEMONSTRATION ONLY — NO MONEY MOVED"], ["Total", "₹15,000"]] },
    ], "Subscription receipt");
    const buffer = Buffer.from(await blob.arrayBuffer());
    assert.equal(buffer.subarray(0, 4).toString(), "%PDF");
    assert.ok(buffer.length > 1000);
    assert.equal(blob.type, "application/pdf");
    assert.ok(harness.texts.includes("DEMONSTRATION ONLY — NO MONEY MOVED"));
    assert.ok(harness.texts.includes("₹15,000"));
    if (logoAvailable) assert.equal(harness.images, 1);
    else assert.ok(harness.texts.includes("KANAKU"));
  });
}

test("both script font files referenced by CSS are bundled in the repository", () => {
  for (const language of ["Tamil", "Malayalam"]) {
    const data = fs.readFileSync(`src/assets/fonts/NotoSans${language}-Regular.ttf`);
    assert.equal(data.readUInt32BE(0), 0x00010000);
    assert.ok(data.length > 10000);
  }
});
