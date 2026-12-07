/* UAC — lexer, parser and interpreter for the browser lab.
 *
 * This is a JavaScript implementation of the language described by UAC.l and
 * UAC.y. The original yacc actions parse and print debug messages; this module
 * executes the intended semantics so the site can run programs in the browser.
 * The Grammar tab documents every difference.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.UAC = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const VARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz".split("");
  const KEYWORDS = ["son_seçenek", "çalıştır", "şayet", "yazzz", "çıkış", "yada", "ve"];
  const SYMBOLS = new Set(["+", "-", "*", "/", "=", "<", ">", ":", "?", "{", "}"]);

  class UACError extends Error {
    constructor(message, line, col) {
      super(message);
      this.name = "UACError";
      this.line = line || 1;
      this.col = col || 1;
    }
    toString() {
      return `${this.message} (line ${this.line}, column ${this.col})`;
    }
  }

  function describe(token) {
    if (token.type === "eof") return "the end of the program";
    if (token.type === "kw") return `keyword “${token.value}”`;
    if (token.type === "id") return `variable “${token.value}”`;
    if (token.type === "num") return `number ${token.value}`;
    return `“${token.value}”`;
  }

  /* --------------------------------------------------------------- scanner */
  function lex(source) {
    const tokens = [];
    let i = 0;
    let line = 1;
    let col = 1;
    const n = source.length;

    function advance(count) {
      for (let k = 0; k < count; k++) {
        if (source[i] === "\n") {
          line++;
          col = 1;
        } else {
          col++;
        }
        i++;
      }
    }

    while (i < n) {
      const ch = source[i];

      if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
        advance(1);
        continue;
      }

      if (ch === "/" && source[i + 1] === "/") {
        while (i < n && source[i] !== "\n") advance(1);
        continue;
      }

      let keyword = null;
      for (const candidate of KEYWORDS) {
        if (source.startsWith(candidate, i)) {
          keyword = candidate;
          break;
        }
      }
      if (keyword) {
        tokens.push({ type: "kw", value: keyword, line, col });
        advance(keyword.length);
        continue;
      }

      if (ch >= "0" && ch <= "9") {
        const startLine = line;
        const startCol = col;
        let raw = "";
        while (i < n && source[i] >= "0" && source[i] <= "9") {
          raw += source[i];
          advance(1);
        }
        tokens.push({ type: "num", value: Number(raw), raw, line: startLine, col: startCol });
        continue;
      }

      if (/[A-Za-z]/.test(ch)) {
        const startLine = line;
        const startCol = col;
        let raw = "";
        while (i < n && /[A-Za-z]/.test(source[i])) {
          raw += source[i];
          advance(1);
        }
        if (raw.length > 1) {
          throw new UACError(
            `“${raw}” is not a variable. UAC names are exactly one letter: a–z or A–Z.`,
            startLine,
            startCol
          );
        }
        tokens.push({ type: "id", value: raw, line: startLine, col: startCol });
        continue;
      }

      if (SYMBOLS.has(ch)) {
        tokens.push({ type: "sym", value: ch, line, col });
        advance(1);
        continue;
      }

      let hint = "";
      if (ch === ";") hint = " UAC ends statements with “:”, not “;”.";
      if (ch === "(" || ch === ")") hint = " UAC has no parentheses; * and / bind before + and −.";
      throw new UACError(`Unexpected character “${ch}”.${hint}`, line, col);
    }

    tokens.push({ type: "eof", value: "<end of file>", line, col });
    return tokens;
  }

  /* ---------------------------------------------------------------- parser */
  class Parser {
    constructor(tokens) {
      this.tokens = tokens;
      this.pos = 0;
    }

    peek(offset) {
      const idx = Math.min(this.pos + (offset || 0), this.tokens.length - 1);
      return this.tokens[idx];
    }

    next() {
      return this.tokens[this.pos++];
    }

    atEnd() {
      return this.peek().type === "eof";
    }

    isSym(value) {
      const t = this.peek();
      return t.type === "sym" && t.value === value;
    }

    isKw(value) {
      const t = this.peek();
      return t.type === "kw" && t.value === value;
    }

    isId() {
      return this.peek().type === "id";
    }

    expectSym(value, message) {
      const t = this.peek();
      if (t.type === "sym" && t.value === value) return this.next();
      throw new UACError(message || `Expected “${value}”, found ${describe(t)}.`, t.line, t.col);
    }

    expectKw(value, message) {
      const t = this.peek();
      if (t.type === "kw" && t.value === value) return this.next();
      throw new UACError(message || `Expected “${value}”, found ${describe(t)}.`, t.line, t.col);
    }

    /* program := statement* */
    parseProgram() {
      const body = [];
      while (!this.atEnd()) body.push(this.parseStatement());
      return { type: "program", body };
    }

    parseStatement() {
      const t = this.peek();
      if (t.type === "kw") {
        if (t.value === "yazzz") return this.parsePrint();
        if (t.value === "çıkış") {
          this.next();
          this.expectSym(":", "Expected “:” after çıkış.");
          return { type: "exit", line: t.line, col: t.col };
        }
        if (t.value === "şayet") return this.parseIf();
        if (t.value === "çalıştır") return this.parseWhile();
        if (t.value === "son_seçenek") {
          throw new UACError("“son_seçenek” must follow the closing “:” of a şayet branch.", t.line, t.col);
        }
        throw new UACError(`“${t.value}” cannot start a statement.`, t.line, t.col);
      }
      if (t.type === "id") return this.parseAssignment(true);
      if (t.type === "sym" && (t.value === "?" || t.value === ":")) {
        throw new UACError(`Unexpected “${t.value}”. A statement starts with a variable, yazzz, şayet, çalıştır or çıkış.`, t.line, t.col);
      }
      throw new UACError(`Expected a statement, found ${describe(t)}.`, t.line, t.col);
    }

    parseAssignment(consumeColon) {
      const id = this.next();
      this.expectSym("=", `Expected “=” after variable “${id.value}”.`);
      const expr = this.parseExpr();
      if (consumeColon) this.expectSym(":", "Expected “:” after the assignment.");
      return { type: "set", name: id.value, expr, line: id.line, col: id.col };
    }

    parsePrint(consumeColon = true) {
      const kw = this.next();
      const expr = this.parseExpr();
      if (consumeColon) this.expectSym(":", "Expected “:” after the printed expression.");
      return { type: "print", expr, line: kw.line, col: kw.col };
    }

    /* A branch body is either one simple statement (original grammar) or a
     * braced list of statements (browser extension). The caller consumes the
     * “:” that closes the branch. */
    parseBody() {
      if (this.isSym("{")) {
        const open = this.next();
        const body = [];
        while (!this.isSym("}")) {
          if (this.atEnd()) {
            throw new UACError("Expected “}” to close this block.", open.line, open.col);
          }
          body.push(this.parseStatement());
        }
        this.next();
        return { braced: true, body, line: open.line, col: open.col };
      }

      const t = this.peek();
      if (t.type === "id") {
        const stmt = this.parseAssignment(false);
        return { braced: false, body: [stmt], line: stmt.line, col: stmt.col };
      }
      if (this.isKw("yazzz")) {
        const stmt = this.parsePrint(false);
        return { braced: false, body: [stmt], line: stmt.line, col: stmt.col };
      }
      if (this.isKw("çıkış")) {
        this.next();
        return { braced: false, body: [{ type: "exit", line: t.line, col: t.col }], line: t.line, col: t.col };
      }
      if (this.isKw("şayet") || this.isKw("çalıştır")) {
        throw new UACError("Put nested control flow inside { } so the closing “:” is unambiguous.", t.line, t.col);
      }
      throw new UACError(
        `Expected one statement or a { } block here, found ${describe(t)}.`,
        t.line,
        t.col
      );
    }

    /* şayet cond ? body : [ son_seçenek body : ] */
    parseIf() {
      const kw = this.next();
      const cond = this.parseCondition();
      this.expectSym("?", "Expected “?” after the şayet condition.");
      const thenBody = this.parseBody();
      this.expectSym(":", "Expected “:” to close the şayet branch.");
      let elseBody = null;
      if (this.isKw("son_seçenek")) {
        this.next();
        elseBody = this.parseBody();
        this.expectSym(":", "Expected “:” to close the son_seçenek branch.");
      }
      return { type: "if", cond, thenBody, elseBody, line: kw.line, col: kw.col };
    }

    /* çalıştır cond ? body : */
    parseWhile() {
      const kw = this.next();
      const cond = this.parseCondition();
      this.expectSym("?", "Expected “?” after the çalıştır condition.");
      const body = this.parseBody();
      this.expectSym(":", "Expected “:” to close the çalıştır body.");
      return { type: "while", cond, body, line: kw.line, col: kw.col };
    }

    /* condition := and ( "yada" and )*
     * and       := comparison ( "ve" comparison )*
     * ve binds tighter than yada, so mixed conditions are not left-to-right. */
    parseCondition() {
      let left = this.parseAnd();
      while (this.isKw("yada")) {
        const op = this.next();
        const right = this.parseAnd();
        left = { type: "logic", op: op.value, left, right, line: op.line, col: op.col };
      }
      return left;
    }

    parseAnd() {
      let left = this.parseComparison();
      while (this.isKw("ve")) {
        const op = this.next();
        const right = this.parseComparison();
        left = { type: "logic", op: op.value, left, right, line: op.line, col: op.col };
      }
      return left;
    }

    parseComparison() {
      const left = this.parseExpr();
      if (this.isSym("<") || this.isSym(">")) {
        const op = this.next();
        const right = this.parseExpr();
        return { type: "compare", op: op.value, left, right, line: op.line, col: op.col };
      }
      if (this.isSym("=")) {
        const t = this.peek();
        throw new UACError("Conditions use “<” or “>”; UAC has no equality operator.", t.line, t.col);
      }
      const t = this.peek();
      throw new UACError(`Expected “<” or “>” to compare values, found ${describe(t)}.`, t.line, t.col);
    }

    parseExpr() {
      return this.parseAdd();
    }

    parseAdd() {
      let node = this.parseMul();
      while (this.isSym("+") || this.isSym("-")) {
        const op = this.next();
        const right = this.parseMul();
        node = { type: "binary", op: op.value, left: node, right, line: op.line, col: op.col };
      }
      return node;
    }

    parseMul() {
      let node = this.parsePrimary();
      while (this.isSym("*") || this.isSym("/")) {
        const op = this.next();
        const right = this.parsePrimary();
        node = { type: "binary", op: op.value, left: node, right, line: op.line, col: op.col };
      }
      return node;
    }

    parsePrimary() {
      const t = this.peek();
      if (t.type === "num") {
        this.next();
        return { type: "number", value: t.value, line: t.line, col: t.col };
      }
      if (t.type === "id") {
        this.next();
        return { type: "var", name: t.value, line: t.line, col: t.col };
      }
      if (t.type === "sym" && (t.value === "(" || t.value === ")")) {
        throw new UACError("Parentheses are not part of UAC. Use the * / before + − precedence.", t.line, t.col);
      }
      if (t.type === "sym" && t.value === "-") {
        throw new UACError("Unary minus is not part of UAC. Write “0 - x” instead.", t.line, t.col);
      }
      if (t.type === "kw") {
        throw new UACError(`Expected a number or variable, found keyword “${t.value}”.`, t.line, t.col);
      }
      throw new UACError(`Expected a number or variable, found ${describe(t)}.`, t.line, t.col);
    }
  }

  function parse(source) {
    const parser = new Parser(lex(source));
    return parser.parseProgram();
  }

  function parseExpression(source) {
    const parser = new Parser(lex(source));
    const expr = parser.parseExpr();
    if (!parser.atEnd()) {
      const t = parser.peek();
      throw new UACError(`Unexpected ${describe(t)} after the expression.`, t.line, t.col);
    }
    return expr;
  }

  /* -------------------------------------------------------------- execution */
  function initialVars() {
    const env = {};
    for (const name of VARS) env[name] = 0;
    return env;
  }

  function evaluate(node, env) {
    switch (node.type) {
      case "number":
        return node.value;
      case "var":
        return env[node.name];
      case "binary": {
        const a = evaluate(node.left, env);
        const b = evaluate(node.right, env);
        if (node.op === "+") return a + b;
        if (node.op === "-") return a - b;
        if (node.op === "*") return a * b;
        if (node.op === "/") {
          if (b === 0) throw new UACError("Division by zero.", node.line, node.col);
          return Math.trunc(a / b);
        }
        break;
      }
    }
    throw new UACError(`Cannot evaluate ${node.type}.`, node.line, node.col);
  }

  function evaluateCondition(node, env) {
    if (node.type === "logic") {
      const left = evaluateCondition(node.left, env);
      if (node.op === "ve") return left && evaluateCondition(node.right, env);
      return left || evaluateCondition(node.right, env);
    }
    const a = evaluate(node.left, env);
    const b = evaluate(node.right, env);
    return node.op === "<" ? a < b : a > b;
  }

  function addTrace(state, limit, event) {
    if (state.trace.length < limit) state.trace.push(event);
    else state.traceOmitted++;
  }

  function executeBlock(statements, env, state, maxSteps, traceLimit) {
    for (const stmt of statements) {
      if (state.halted) return;
      state.steps++;
      if (state.steps > maxSteps) {
        state.halted = "step-limit";
        return;
      }
      executeStatement(stmt, env, state, maxSteps, traceLimit);
    }
  }

  function executeStatement(stmt, env, state, maxSteps, traceLimit) {
    switch (stmt.type) {
      case "set": {
        const value = evaluate(stmt.expr, env);
        env[stmt.name] = value;
        state.assigned.add(stmt.name);
        addTrace(state, traceLimit, {
          kind: "set",
          line: stmt.line,
          text: `${stmt.name} = ${value}`,
        });
        return;
      }
      case "print": {
        const value = evaluate(stmt.expr, env);
        state.output.push(value);
        addTrace(state, traceLimit, {
          kind: "print",
          line: stmt.line,
          text: `yazzz → ${value}`,
        });
        return;
      }
      case "exit":
        state.halted = "exit";
        addTrace(state, traceLimit, { kind: "exit", line: stmt.line, text: "çıkış" });
        return;
      case "if": {
        const taken = evaluateCondition(stmt.cond, env);
        addTrace(state, traceLimit, {
          kind: "if",
          line: stmt.line,
          text: taken ? "şayet → then" : stmt.elseBody ? "şayet → else" : "şayet → skipped",
        });
        if (taken) executeBlock(stmt.thenBody.body, env, state, maxSteps, traceLimit);
        else if (stmt.elseBody) executeBlock(stmt.elseBody.body, env, state, maxSteps, traceLimit);
        return;
      }
      case "while": {
        let iteration = 0;
        while (true) {
          if (state.halted) return;
          state.steps++;
          if (state.steps > maxSteps) {
            state.halted = "step-limit";
            return;
          }
          if (!evaluateCondition(stmt.cond, env)) break;
          iteration++;
          state.iterations++;
          addTrace(state, traceLimit, {
            kind: "while",
            line: stmt.line,
            text: `çalıştır · iteration ${iteration}`,
          });
          executeBlock(stmt.body.body, env, state, maxSteps, traceLimit);
        }
        return;
      }
      default:
        throw new UACError(`Unknown statement “${stmt.type}”.`, stmt.line, stmt.col);
    }
  }

  function emptyResult(error, env) {
    return {
      ok: false,
      halted: null,
      error,
      output: [],
      vars: env || initialVars(),
      steps: 0,
      iterations: 0,
      assigned: [],
      trace: [],
      traceOmitted: 0,
    };
  }

  function run(source, options) {
    const opts = options || {};
    const maxSteps = Number.isFinite(opts.maxSteps) ? opts.maxSteps : 100000;
    const traceLimit = Number.isFinite(opts.traceLimit) ? opts.traceLimit : 120;
    const env = initialVars();
    const state = {
      steps: 0,
      iterations: 0,
      output: [],
      trace: [],
      traceOmitted: 0,
      halted: null,
      assigned: new Set(),
    };

    let ast;
    try {
      ast = parse(source);
    } catch (error) {
      return emptyResult(error, env);
    }

    try {
      executeBlock(ast.body, env, state, maxSteps, traceLimit);
    } catch (error) {
      if (!(error instanceof UACError)) throw error;
      return {
        ok: false,
        halted: state.halted,
        error,
        output: state.output,
        vars: env,
        steps: state.steps,
        iterations: state.iterations,
        assigned: Array.from(state.assigned),
        trace: state.trace,
        traceOmitted: state.traceOmitted,
      };
    }

    return {
      ok: true,
      halted: state.halted,
      error: null,
      output: state.output,
      vars: env,
      steps: state.steps,
      iterations: state.iterations,
      assigned: Array.from(state.assigned),
      trace: state.trace,
      traceOmitted: state.traceOmitted,
    };
  }

  return {
    VARS,
    KEYWORDS,
    UACError,
    lex,
    parse,
    parseExpression,
    run,
    initialVars,
  };
});
