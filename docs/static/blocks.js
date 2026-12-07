/* UAC block editor: Scratch-style stacks that compile to UAC. */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const palette = $("palette");
  const workspace = $("block-root");
  const codeEl = $("block-code");
  const statusEl = $("block-status");
  const outputEl = $("block-output");
  const errorEl = $("block-error");
  const stepsEl = $("block-steps");
  const activeEl = $("active-target");

  const COLORS = {
    set: "var(--blue)",
    say: "var(--accent)",
    if: "var(--amber)",
    while: "var(--violet)",
    exit: "var(--danger)",
  };
  const LABELS = { set: "set", say: "say", if: "if / else", while: "while", exit: "exit" };

  let nextId = 1;
  let activePath = "root";

  function id() {
    return nextId++;
  }

  const demoProgram = () => [
    { id: id(), type: "set", var: "i", expr: "0" },
    {
      id: id(),
      type: "while",
      cond: { left: "i", op: "<", right: "3", join: "", left2: "0", op2: "<", right2: "0" },
      body: [
        { id: id(), type: "set", var: "i", expr: "i + 1" },
        { id: id(), type: "say", expr: "i" },
      ],
    },
  ];

  let program = demoProgram();

  /* ------------------------------------------------------------- path model */
  function resolveList(path) {
    if (path === "root") return program;
    const segments = path.split("|").slice(1);
    let list = program;
    for (const segment of segments) {
      const [rawId, key] = segment.split(":");
      const block = list.find((item) => String(item.id) === rawId);
      if (!block || !Array.isArray(block[key])) throw new Error("bad block path");
      list = block[key];
    }
    return list;
  }

  function normalizeActive() {
    try {
      resolveList(activePath);
    } catch {
      activePath = "root";
    }
  }

  function activeLabel() {
    if (activePath === "root") return "main program";
    const segments = activePath.split("|").slice(1);
    const keys = segments.map((segment) => segment.split(":")[1]);
    const last = keys[keys.length - 1];
    const name = last === "then" ? "then branch" : last === "else" ? "else branch" : "loop body";
    return keys.length > 1 ? `${name} (depth ${keys.length})` : name;
  }

  /* --------------------------------------------------------------- rendering */
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function option(value, label, selected) {
    const opt = document.createElement("option");
    opt.value = value;
    opt.textContent = label;
    if (selected) opt.selected = true;
    return opt;
  }

  function exprBad(value) {
    try {
      UAC.parseExpression(value);
      return false;
    } catch {
      return true;
    }
  }

  function exprInput(value, field, block, extraClass) {
    const input = document.createElement("input");
    input.type = "text";
    input.value = value;
    input.dataset.field = field;
    input.spellcheck = false;
    input.setAttribute("aria-label", field);
    if (extraClass) input.className = extraClass;
    if (exprBad(value)) {
      input.classList.add("is-bad");
      input.title = "Not a valid UAC expression";
    }
    input.addEventListener("input", () => {
      block[field] = input.value;
      const bad = exprBad(input.value);
      input.classList.toggle("is-bad", bad);
      input.title = bad ? "Not a valid UAC expression" : "";
      const wrap = input.closest(".blk");
      const sub = wrap && wrap.querySelector(".blk-sub");
      if (sub) sub.textContent = summary(block);
      updatePreview();
    });
    return input;
  }

  function condPart(block, field, value, label) {
    const input = document.createElement("input");
    input.type = "text";
    input.value = value;
    input.dataset.cond = field;
    input.spellcheck = false;
    input.setAttribute("aria-label", label);
    if (exprBad(value)) {
      input.classList.add("is-bad");
      input.title = "Not a valid UAC expression";
    }
    input.addEventListener("input", () => {
      block.cond[field] = input.value;
      const bad = exprBad(input.value);
      input.classList.toggle("is-bad", bad);
      input.title = bad ? "Not a valid UAC expression" : "";
      updatePreview();
    });
    return input;
  }

  function conditionRow(block) {
    const row = el("div", "blk-row");
    row.append(el("span", "", block.type === "while" ? "while" : "if"));
    row.append(condPart(block, "left", block.cond.left, "left expression"));
    const op = document.createElement("select");
    op.dataset.cond = "op";
    op.setAttribute("aria-label", "comparison");
    op.append(option("<", "<", block.cond.op === "<"), option(">", ">", block.cond.op === ">"));
    op.addEventListener("change", () => {
      block.cond.op = op.value;
      updatePreview();
    });
    row.append(op);
    row.append(condPart(block, "right", block.cond.right, "right expression"));

    const join = document.createElement("select");
    join.dataset.cond = "join";
    join.setAttribute("aria-label", "join another comparison");
    join.append(option("", "—", block.cond.join === ""), option("ve", "ve", block.cond.join === "ve"), option("yada", "yada", block.cond.join === "yada"));
    join.addEventListener("change", () => {
      block.cond.join = join.value;
      renderWorkspace();
      updatePreview();
    });
    row.append(join);

    if (block.cond.join) {
      row.append(condPart(block, "left2", block.cond.left2, "second left expression"));
      const op2 = document.createElement("select");
      op2.dataset.cond = "op2";
      op2.setAttribute("aria-label", "second comparison");
      op2.append(option("<", "<", block.cond.op2 === "<"), option(">", ">", block.cond.op2 === ">"));
      op2.addEventListener("change", () => {
        block.cond.op2 = op2.value;
        updatePreview();
      });
      row.append(op2);
      row.append(condPart(block, "right2", block.cond.right2, "second right expression"));
    }
    return row;
  }

  function buildList(list, path) {
    const box = el("div", "block-list");
    box.dataset.path = path;
    if (path === activePath) box.classList.add("is-active");
    if (!list.length) box.classList.add("is-empty");

    for (const block of list) {
      box.append(buildBlock(block, path));
    }

    box.addEventListener("click", (event) => {
      if (event.target.closest(".block-list") !== box) return;
      if (event.target.closest(".blk")) return;
      setActive(path);
    });

    box.addEventListener("dragover", (event) => {
      event.preventDefault();
      event.stopPropagation();
      box.classList.add("is-over");
    });
    box.addEventListener("dragleave", (event) => {
      if (!box.contains(event.relatedTarget)) box.classList.remove("is-over");
    });
    box.addEventListener("drop", (event) => {
      event.preventDefault();
      event.stopPropagation();
      box.classList.remove("is-over");
      const type = event.dataTransfer.getData("text/uac-block");
      if (!type) return;
      const list2 = resolveList(path);
      list2.push(makeBlock(type));
      activePath = path;
      renderWorkspace();
      runBlocks();
    });

    return box;
  }

  function actionButton(label, action, title) {
    const button = el("button", action === "del" ? "del" : "", label);
    button.type = "button";
    button.dataset.act = action;
    button.title = title;
    return button;
  }

  function buildBlock(block, listPath) {
    const wrap = el("div", "blk");
    wrap.dataset.id = String(block.id);
    wrap.dataset.list = listPath;
    wrap.style.setProperty("--blk", COLORS[block.type]);

    const head = el("div", "blk-head");
    head.append(el("span", "blk-title", LABELS[block.type]));
    head.append(el("span", "blk-sub", summary(block)));
    const actions = el("div", "blk-actions");
    actions.append(
      actionButton("↑", "up", "move up"),
      actionButton("↓", "down", "move down"),
      actionButton("×", "del", "delete")
    );
    head.append(actions);
    wrap.append(head);

    const body = el("div", "blk-body");

    if (block.type === "set") {
      const row = el("div", "blk-row");
      row.append(el("span", "", "set"));
      const select = document.createElement("select");
      select.dataset.field = "var";
      select.setAttribute("aria-label", "variable");
      for (const name of UAC.VARS) select.append(option(name, name, name === block.var));
      select.addEventListener("change", () => {
        block.var = select.value;
        updatePreview();
        const sub = wrap.querySelector(".blk-sub");
        if (sub) sub.textContent = summary(block);
      });
      row.append(select, el("span", "", "to"));
      row.append(exprInput(block.expr, "expr", block, ""));
      body.append(row);
    }

    if (block.type === "say") {
      const row = el("div", "blk-row");
      row.append(el("span", "", "say"));
      row.append(exprInput(block.expr, "expr", block, ""));
      body.append(row);
    }

    if (block.type === "if" || block.type === "while") {
      body.append(conditionRow(block));
      if (block.type === "if") {
        body.append(nested(block, "then", "then", listPath));
        body.append(nested(block, "else", "else", listPath));
      } else {
        body.append(nested(block, "body", "do", listPath));
      }
    }

    if (block.type === "exit") {
      body.append(el("div", "blk-row", "stop the program"));
    }

    wrap.append(body);
    return wrap;
  }

  function nested(block, key, label, parentPath) {
    const wrap = el("div", "nested");
    wrap.append(el("span", "nested-label", label));
    wrap.append(buildList(block[key], `${parentPath}|${block.id}:${key}`));
    return wrap;
  }

  function summary(block) {
    if (block.type === "set") return `${block.var} = ${block.expr}`;
    if (block.type === "say") return block.expr;
    if (block.type === "if") return "condition";
    if (block.type === "while") return "loop";
    return "stop";
  }

  function setActive(path) {
    activePath = path;
    activeEl.textContent = activeLabel();
    for (const box of document.querySelectorAll(".block-list")) {
      box.classList.toggle("is-active", box.dataset.path === path);
    }
  }

  function renderWorkspace() {
    normalizeActive();
    workspace.innerHTML = "";
    const list = resolveList("root");
    workspace.classList.toggle("is-empty", !list.length);
    workspace.classList.toggle("is-active", activePath === "root");
    workspace.dataset.path = "root";

    for (const block of list) {
      workspace.append(buildBlock(block, "root"));
    }

    // Root-level drag and drop, mirrored from buildList for the root node.
    if (!workspace.dataset.bound) {
      workspace.dataset.bound = "1";
      workspace.addEventListener("click", (event) => {
        if (event.target.closest(".block-list") !== workspace) return;
        if (event.target.closest(".blk")) return;
        setActive("root");
      });
      workspace.addEventListener("dragover", (event) => {
        event.preventDefault();
        workspace.classList.add("is-over");
      });
      workspace.addEventListener("dragleave", (event) => {
        if (!workspace.contains(event.relatedTarget)) workspace.classList.remove("is-over");
      });
      workspace.addEventListener("drop", (event) => {
        event.preventDefault();
        workspace.classList.remove("is-over");
        const type = event.dataTransfer.getData("text/uac-block");
        if (!type) return;
        program.push(makeBlock(type));
        setActive("root");
        renderWorkspace();
        runBlocks();
      });
    }

    activeEl.textContent = activeLabel();
    updatePreview();
  }

  /* --------------------------------------------------------------- operations */
  function makeBlock(type) {
    if (type === "set") return { id: id(), type, var: "a", expr: "0" };
    if (type === "say") return { id: id(), type, expr: "a" };
    if (type === "exit") return { id: id(), type };
    if (type === "if") {
      return {
        id: id(),
        type,
        cond: { left: "a", op: "<", right: "b", join: "", left2: "0", op2: "<", right2: "0" },
        then: [],
        else: [],
      };
    }
    return {
      id: id(),
      type: "while",
      cond: { left: "a", op: "<", right: "b", join: "", left2: "0", op2: "<", right2: "0" },
      body: [],
    };
  }

  function addBlock(type) {
    resolveList(activePath).push(makeBlock(type));
    renderWorkspace();
    runBlocks();
  }

  palette.addEventListener("click", (event) => {
    const item = event.target.closest(".palette-item");
    if (item) addBlock(item.dataset.block);
  });

  palette.addEventListener("dragstart", (event) => {
    const item = event.target.closest(".palette-item");
    if (!item) return;
    event.dataTransfer.setData("text/uac-block", item.dataset.block);
    event.dataTransfer.effectAllowed = "copy";
  });

  workspace.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-act]");
    if (!button) return;
    const wrap = button.closest(".blk");
    if (!wrap) return;
    const listPath = wrap.dataset.list;
    const blockId = Number(wrap.dataset.id);
    const list = resolveList(listPath);
    const index = list.findIndex((item) => item.id === blockId);
    if (index < 0) return;

    if (button.dataset.act === "del") {
      list.splice(index, 1);
      if (activePath.includes(`|${blockId}:`) || activePath === `root|${blockId}`) activePath = "root";
      renderWorkspace();
      runBlocks();
      return;
    }
    const delta = button.dataset.act === "up" ? -1 : 1;
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    const [item] = list.splice(index, 1);
    list.splice(target, 0, item);
    renderWorkspace();
    runBlocks();
  });

  $("clear-blocks").addEventListener("click", () => {
    program = [];
    activePath = "root";
    renderWorkspace();
    outputEl.innerHTML = "";
    const p = el("span", "placeholder", "add a block and run it");
    outputEl.append(p);
    statusEl.className = "status";
    statusEl.textContent = "ready";
    stepsEl.textContent = "0";
    errorEl.hidden = true;
  });

  $("demo-blocks").addEventListener("click", () => {
    program = demoProgram();
    activePath = "root";
    renderWorkspace();
    runBlocks();
  });

  /* --------------------------------------------------------------- compiling */
  function compileCondition(cond) {
    let text = `${cond.left.trim() || "0"} ${cond.op} ${cond.right.trim() || "0"}`;
    if (cond.join) {
      text += ` ${cond.join} ${cond.left2.trim() || "0"} ${cond.op2} ${cond.right2.trim() || "0"}`;
    }
    return text;
  }

  function compileList(list, indent) {
    const lines = [];
    for (const block of list) {
      if (block.type === "set") {
        lines.push(`${indent}${block.var} = ${block.expr.trim() || "0"}:`);
      } else if (block.type === "say") {
        lines.push(`${indent}yazzz ${block.expr.trim() || "0"}:`);
      } else if (block.type === "exit") {
        lines.push(`${indent}çıkış:`);
      } else if (block.type === "if") {
        lines.push(`${indent}şayet ${compileCondition(block.cond)} ? {`);
        lines.push(...compileList(block.then, indent + "  "));
        if (block.else.length) {
          lines.push(`${indent}} : son_seçenek {`);
          lines.push(...compileList(block.else, indent + "  "));
          lines.push(`${indent}} :`);
        } else {
          lines.push(`${indent}} :`);
        }
      } else if (block.type === "while") {
        lines.push(`${indent}çalıştır ${compileCondition(block.cond)} ? {`);
        lines.push(...compileList(block.body, indent + "  "));
        lines.push(`${indent}} :`);
      }
    }
    return lines;
  }

  function compile() {
    return compileList(program, "").join("\n") + (program.length ? "\n" : "");
  }

  /* An expression input is empty or does not parse: report it before running so
   * the generated code and the output cannot disagree. */
  function invalidField(list) {
    for (const block of list) {
      if (block.type === "set" || block.type === "say") {
        if (exprBad(block.expr)) return block.expr.trim() ? `“${block.expr}” is not a valid expression` : "a block has an empty expression";
      }
      if (block.type === "if" || block.type === "while") {
        const parts = [block.cond.left, block.cond.right];
        if (block.cond.join) parts.push(block.cond.left2, block.cond.right2);
        for (const part of parts) {
          if (exprBad(part)) return part.trim() ? `“${part}” is not a valid expression` : "a condition has an empty expression";
        }
        if (block.type === "if") {
          const bad = invalidField(block.then) || invalidField(block.else);
          if (bad) return bad;
        } else {
          const bad = invalidField(block.body);
          if (bad) return bad;
        }
      }
    }
    return null;
  }

  function updatePreview() {
    codeEl.textContent = compile() || "// add a block to begin\n";
  }

  /* ------------------------------------------------------------------- output */
  function renderBlockOutput(result) {
    outputEl.innerHTML = "";
    if (!result.output.length && !result.error) {
      outputEl.append(el("span", "placeholder", result.halted === "exit" ? "program exited with no output" : "program finished with no output"));
    } else {
      for (const value of result.output) {
        outputEl.append(el("div", "", String(value)));
      }
    }

    if (result.error) {
      statusEl.className = "status err";
      statusEl.textContent = "error";
      errorEl.hidden = false;
      errorEl.textContent = `line ${result.error.line}, column ${result.error.col} · ${result.error.message}`;
    } else {
      errorEl.hidden = true;
      if (result.halted === "step-limit") {
        statusEl.className = "status warn";
        statusEl.textContent = "step limit";
      } else {
        statusEl.className = "status ok";
        statusEl.textContent = result.halted === "exit" ? "exit" : "ok";
      }
    }
    stepsEl.textContent = result.steps.toLocaleString();
  }

  function runBlocks() {
    const problem = invalidField(program);
    if (problem) {
      outputEl.innerHTML = "";
      outputEl.append(el("span", "placeholder", "fix the highlighted block before running"));
      statusEl.className = "status err";
      statusEl.textContent = "invalid";
      errorEl.hidden = false;
      errorEl.textContent = problem;
      stepsEl.textContent = "0";
      return;
    }
    const result = UAC.run(compile(), { maxSteps: 100000, traceLimit: 60 });
    renderBlockOutput(result);
  }

  $("run-blocks").addEventListener("click", runBlocks);

  $("copy-blocks").addEventListener("click", async () => {
    const text = compile();
    const button = $("copy-blocks");
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = "Copied";
      setTimeout(() => {
        button.textContent = "Copy";
      }, 1200);
    } catch {
      button.textContent = "Copy failed";
      setTimeout(() => {
        button.textContent = "Copy";
      }, 1400);
    }
  });

  // Initial paint. The HTML preview is replaced with the compiled demo.
  renderWorkspace();
  runBlocks();
})();
