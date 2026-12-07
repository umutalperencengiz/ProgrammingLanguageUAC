const test = require("node:test");
const assert = require("node:assert/strict");

const UAC = require("../docs/static/uac.js");

function output(source) {
  return UAC.run(source).output;
}

test("arithmetic respects * / before + -", () => {
  assert.deepEqual(output("a = 2 + 3 * 4:\nyazzz a:"), [14]);
});

test("subtraction is left associative", () => {
  assert.deepEqual(output("a = 10 - 3 - 2:\nyazzz a:"), [5]);
});

test("division truncates toward zero", () => {
  assert.deepEqual(output("yazzz 7 / 2:\nyazzz 0 - 7 / 2:"), [3, -3]);
});

test("variables start at zero", () => {
  assert.deepEqual(output("yazzz q:"), [0]);
});

test("if chooses the then branch", () => {
  const source = "a = 3:\nb = 9:\nşayet a < b ? {\n  yazzz 1:\n} : son_seçenek {\n  yazzz 0:\n} :";
  assert.deepEqual(output(source), [1]);
});

test("if chooses the else branch", () => {
  const source = "a = 3:\nb = 9:\nşayet a > b ? {\n  yazzz 1:\n} : son_seçenek {\n  yazzz 0:\n} :";
  assert.deepEqual(output(source), [0]);
});

test("a simple one-statement branch still works", () => {
  const source = "a = 3:\nb = 9:\nşayet a < b ? c = 1 : son_seçenek c = 0 :\nyazzz c:";
  assert.deepEqual(output(source), [1]);
});

test("while loops and prints each iteration", () => {
  const source = "i = 0:\nçalıştır i < 5 ? {\n  i = i + 1:\n  yazzz i:\n} :";
  assert.deepEqual(output(source), [1, 2, 3, 4, 5]);
});

test("factorial of five", () => {
  const source =
    "n = 5:\nf = 1:\nçalıştır 1 < n ? {\n  f = f * n:\n  n = n - 1:\n} :\nyazzz f:";
  assert.deepEqual(output(source), [120]);
});

test("ve and yada combine comparisons", () => {
  const source =
    "a = 3:\nb = 9:\nşayet a < b ve b > 5 ? {\n  yazzz 1:\n} :\nşayet a > b yada b > 5 ? {\n  yazzz 2:\n} :";
  assert.deepEqual(output(source), [1, 2]);
});

test("ve binds tighter than yada", () => {
  // true or (false and false) is true. Left-to-right would be (true or false) and false.
  const source = "şayet 1 < 2 yada 3 > 4 ve 5 > 6 ? {\n  yazzz 1:\n} :";
  assert.deepEqual(output(source), [1]);
});

test("çıkış stops the program", () => {
  assert.deepEqual(output("yazzz 1:\nçıkış:\nyazzz 2:"), [1]);
});

test("comments are ignored", () => {
  const source = "// this is a comment\na = 1: // trailing\n yazzz a:";
  assert.deepEqual(output(source), [1]);
});

test("the step limit stops an infinite loop", () => {
  const result = UAC.run("çalıştır 1 < 2 ? {\n  yazzz 1:\n} :", { maxSteps: 50 });
  assert.equal(result.ok, true);
  assert.equal(result.halted, "step-limit");
  assert.ok(result.steps >= 50);
});

test("division by zero is a runtime error", () => {
  const result = UAC.run("a = 4:\nyazzz a / 0:");
  assert.equal(result.ok, false);
  assert.match(result.error.message, /Division by zero/);
  assert.equal(result.error.line, 2);
});

test("a missing colon reports its location", () => {
  const result = UAC.run("a = 1\nyazzz a:");
  assert.equal(result.ok, false);
  assert.match(result.error.message, /Expected “:”/);
  assert.equal(result.error.line, 2);
});

test("multi-letter names get a useful error", () => {
  const result = UAC.run("total = 1:");
  assert.equal(result.ok, false);
  assert.match(result.error.message, /exactly one letter/);
});

test("semicolons are rejected with a hint", () => {
  const result = UAC.run("a = 1;");
  assert.equal(result.ok, false);
  assert.match(result.error.message, /not “;”/);
});

test("equality is rejected with a hint", () => {
  const result = UAC.run("şayet a = 1 ? { yazzz 1: } :");
  assert.equal(result.ok, false);
  assert.match(result.error.message, /no equality operator/);
});

test("parseExpression validates block expressions", () => {
  assert.equal(UAC.parseExpression("a + 10").type, "binary");
  assert.throws(() => UAC.parseExpression("a +"), /Expected a number or variable/);
  assert.throws(() => UAC.parseExpression("hello"), /exactly one letter/);
});

test("trace records assignments, prints and loop iterations", () => {
  const result = UAC.run("i = 0:\nçalıştır i < 2 ? {\n  i = i + 1:\n  yazzz i:\n} :");
  const kinds = result.trace.map((event) => event.kind);
  assert.ok(kinds.includes("set"));
  assert.ok(kinds.includes("print"));
  assert.equal(kinds.filter((kind) => kind === "while").length, 2);
});
