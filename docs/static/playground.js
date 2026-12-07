/* UAC playground: editor, examples, output, variables and trace. */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const code = $("code");
  const gutter = $("code-gutter");
  const status = $("code-status");
  const consoleEl = $("console");
  const errorBox = $("error-box");
  const varsEl = $("vars");
  const traceEl = $("trace");
  const traceMore = $("trace-more");
  const stepsEl = $("steps");
  const iterationsEl = $("iterations");
  const touchedEl = $("touched");
  const outputCount = $("output-count");

  const EXAMPLES = {
    count: {
      label: "count to 5",
      code: "i = 0:\nçalıştır i < 5 ? {\n  i = i + 1:\n  yazzz i:\n} :",
    },
    factorial: {
      label: "factorial",
      code: "n = 5:\nf = 1:\nçalıştır 1 < n ? {\n  f = f * n:\n  n = n - 1:\n} :\nyazzz f:",
    },
    ifelse: {
      label: "if / else",
      code: "a = 7:\nb = 12:\nşayet a < b ? {\n  yazzz 1:\n} : son_seçenek {\n  yazzz 0:\n} :",
    },
    andor: {
      label: "ve / yada",
      code: "a = 3:\nb = 9:\nşayet a < b ve b > 5 ? {\n  yazzz 1:\n} :\nşayet a > b yada b > 5 ? {\n  yazzz 2:\n} :",
    },
    arithmetic: {
      label: "arithmetic",
      code: "a = 10:\nb = 20:\nc = a + b * 2:\nyazzz c:\nyazzz 7 / 2:",
    },
    exit: {
      label: "çıkış",
      code: "yazzz 1:\nçıkış:\nyazzz 2:",
    },
  };

  let errorLine = 0;

  function syncGutter() {
    const lines = Math.max(1, code.value.split("\n").length);
    let out = "";
    for (let i = 1; i <= lines; i++) {
      out += i === errorLine ? `<span class="err">${i}</span>` : `${i}`;
      if (i !== lines) out += "\n";
    }
    gutter.innerHTML = out;
    gutter.scrollTop = code.scrollTop;
  }

  function setStatus(text, kind) {
    status.textContent = text;
    status.className = "status" + (kind ? " " + kind : "");
  }

  function clearOutput(message) {
    consoleEl.innerHTML = "";
    const p = document.createElement("span");
    p.className = "placeholder";
    p.textContent = message;
    consoleEl.appendChild(p);
  }

  function renderOutput(values, halted) {
    consoleEl.innerHTML = "";
    if (!values.length) {
      clearOutput(halted === "exit" ? "program exited with no output" : "program finished with no output");
      return;
    }
    values.forEach((value, index) => {
      const row = document.createElement("div");
      row.className = "out-line";
      const n = document.createElement("i");
      n.textContent = index + 1;
      const v = document.createElement("b");
      v.textContent = String(value);
      row.append(n, v);
      consoleEl.appendChild(row);
    });
  }

  function renderVars(result) {
    varsEl.innerHTML = "";
    const assigned = new Set(result.assigned || []);
    for (const name of UAC.VARS) {
      const cell = document.createElement("div");
      cell.className = "var-cell";
      const value = result.vars[name];
      if (value !== 0) cell.classList.add("is-set");
      cell.title = `${name} = ${value}${assigned.has(name) ? " (assigned)" : ""}`;
      const letter = document.createElement("b");
      letter.textContent = name;
      const val = document.createElement("span");
      val.textContent = String(value);
      cell.append(letter, val);
      varsEl.appendChild(cell);
    }
  }

  function renderTrace(result) {
    traceEl.innerHTML = "";
    if (!result.trace.length) {
      const p = document.createElement("span");
      p.className = "placeholder";
      p.style.fontSize = "11px";
      p.textContent = "assignments and prints will appear here";
      traceEl.appendChild(p);
    } else {
      for (const event of result.trace) {
        const row = document.createElement("div");
        row.className = "trace-row k-" + event.kind;
        const ln = document.createElement("span");
        ln.className = "ln";
        ln.textContent = "L" + event.line;
        const body = document.createElement("span");
        const kind = document.createElement("span");
        kind.className = "kind";
        kind.textContent = event.kind;
        body.append(kind, document.createTextNode(event.text));
        row.append(ln, body);
        traceEl.appendChild(row);
      }
    }
    if (result.traceOmitted > 0) {
      traceMore.hidden = false;
      traceMore.textContent = `+ ${result.traceOmitted.toLocaleString()} more events not shown`;
    } else {
      traceMore.hidden = true;
      traceMore.textContent = "";
    }
  }

  function render(result, haltedMessage) {
    errorLine = result.error ? result.error.line : 0;
    syncGutter();

    if (result.error) {
      setStatus("error", "err");
      errorBox.hidden = false;
      errorBox.innerHTML = "";
      const strong = document.createElement("b");
      strong.textContent = `line ${result.error.line}, column ${result.error.col} · `;
      errorBox.append(strong, document.createTextNode(result.error.message));
    } else {
      errorBox.hidden = true;
      if (result.halted === "step-limit") setStatus("step limit", "warn");
      else if (result.halted === "exit") setStatus("exit", "ok");
      else setStatus("ok", "ok");
    }

    renderOutput(result.output, result.halted);
    if (haltedMessage && !result.error) {
      const note = document.createElement("div");
      note.className = "out-line";
      note.style.marginTop = "8px";
      note.style.color = "var(--amber)";
      note.textContent = haltedMessage;
      consoleEl.appendChild(note);
    }
    renderVars(result);
    renderTrace(result);

    stepsEl.textContent = result.steps.toLocaleString();
    iterationsEl.textContent = result.iterations.toLocaleString();
    touchedEl.textContent = result.assigned.length ? result.assigned.join(" ") : "–";
    outputCount.textContent = result.output.length ? `${result.output.length} line${result.output.length === 1 ? "" : "s"}` : "—";
  }

  function run() {
    const result = UAC.run(code.value, { maxSteps: 100000, traceLimit: 120 });
    let haltedMessage = "";
    if (result.halted === "step-limit") {
      haltedMessage = "(stopped at 100,000 steps — check that the loop changes its condition)";
    }
    render(result, haltedMessage);
  }

  function setCode(text, key) {
    code.value = text;
    errorLine = 0;
    for (const button of document.querySelectorAll("#examples button")) {
      button.setAttribute("aria-pressed", button.dataset.example === key ? "true" : "false");
    }
    syncGutter();
    run();
  }

  for (const button of document.querySelectorAll("#examples button")) {
    button.addEventListener("click", () => {
      const example = EXAMPLES[button.dataset.example];
      if (example) setCode(example.code, button.dataset.example);
    });
  }

  $("run-code").addEventListener("click", run);
  $("reset-code").addEventListener("click", () => setCode(EXAMPLES.count.code, "count"));

  code.addEventListener("input", () => {
    errorLine = 0;
    syncGutter();
    setStatus("edited", "");
  });

  code.addEventListener("scroll", () => {
    gutter.scrollTop = code.scrollTop;
  });

  code.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      run();
      return;
    }
    if (event.key === "Tab") {
      event.preventDefault();
      const start = code.selectionStart;
      const end = code.selectionEnd;
      code.setRangeText("  ", start, end, "end");
      syncGutter();
    }
  });

  // The initial text in the HTML is the "count to 5" example.
  syncGutter();
  run();
})();
