const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const React = require("react");

function calendar(value = "2026-06-10", limits = {}) {
  const state = [];
  let cursor = 0;
  const changes = [];
  const output = {};
  const source = ts.transpileModule(fs.readFileSync("src/app/components/DatePicker.tsx", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const mockRequire = name => {
    if (name === "react") return {
      useState(initial) {
        const index = cursor++;
        if (!(index in state)) state[index] = initial;
        return [state[index], next => { state[index] = next; }];
      },
      useEffect() {},
      useRef: () => ({ current: null }),
    };
    if (name === "../lib/dates") return {
      parseCalendarDate: text => /^\d{4}-\d{2}-\d{2}$/.test(text) ? new Date(`${text}T00:00:00`) : null,
    };
    if (name === "./ui/button") return { Button: "button" };
    return require(name);
  };
  new Function("require", "exports", source)(mockRequire, output);
  let tree;
  const render = () => {
    cursor = 0;
    tree = output.DatePickerInput({ value, onChange: date => changes.push(date), ...limits });
  };
  const nodes = () => {
    const found = [];
    function visit(node) {
      if (!React.isValidElement(node)) return;
      found.push(node);
      React.Children.forEach(node.props.children, visit);
    }
    visit(tree);
    return found;
  };
  const click = predicate => {
    const node = nodes().find(predicate);
    assert.ok(node, "control exists");
    assert.ok(!node.props.disabled, "control is enabled");
    node.props.onClick();
    render();
  };
  render();
  click(node => node.props["aria-haspopup"] === "dialog");
  return { click, nodes, changes };
}

test("a day is staged until OK, which commits exactly once", () => {
  const picker = calendar();
  picker.click(node => node.props["aria-label"] === "12 June 2026");
  assert.deepEqual(picker.changes, []);
  assert.equal(picker.nodes().find(node => node.props["aria-label"] === "12 June 2026").props["aria-pressed"], true);
  picker.click(node => node.props.children === "OK");
  assert.deepEqual(picker.changes, ["2026-06-12"]);
  assert.ok(!picker.nodes().some(node => node.props.role === "dialog"));
});

test("Cancel discards selection and reopening restores the saved date", () => {
  const picker = calendar();
  picker.click(node => node.props["aria-label"] === "12 June 2026");
  picker.click(node => node.props.children === "Cancel");
  assert.deepEqual(picker.changes, []);
  picker.click(node => node.props["aria-haspopup"] === "dialog");
  assert.equal(picker.nodes().find(node => node.props["aria-label"] === "10 June 2026").props["aria-pressed"], true);
});

test("Clear date also requires OK", () => {
  const picker = calendar();
  picker.click(node => node.props.children === "Clear date");
  assert.deepEqual(picker.changes, []);
  picker.click(node => node.props.children === "OK");
  assert.deepEqual(picker.changes, [""]);
});

test("dates outside the allowed range remain disabled", () => {
  const picker = calendar("2026-06-10", { min: "2026-06-09", max: "2026-06-15" });
  for (const label of ["8 June 2026", "16 June 2026"]) {
    assert.equal(picker.nodes().find(node => node.props["aria-label"] === label).props.disabled, true);
  }
});
